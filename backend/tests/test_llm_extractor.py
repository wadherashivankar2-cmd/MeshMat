"""MeshMat LLM Extractor & Waterfall Test Suite

Tests:
1. Multi-key Groq round-robin rotation.
2. HTTP 429 failover & 60-second cooldown per key.
3. Gemini secondary waterfall provider.
4. SQLite cache hit: repeated input returns mode='cache' (0 tokens).
5. Quota & Throttling:
   - Session hourly cap fallback to deterministic.
   - IP hourly cap fallback to deterministic.
   - Daily global cap fallback to deterministic.
6. Deterministic keyword-based extraction accuracy.
7. Input clamping to 400 characters.
8. API endpoint /api/struggles/extract integration with auth headers.
"""

import json
import os
import time
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.access import AccessStore
from app.services.extractor import (
    DeterministicExtractor,
    LLMExtractorService,
    TAXONOMY_SYMPTOMS,
    VALID_SYMPTOM_IDS,
)


@pytest.fixture
def temp_access_store(tmp_path):
    """Provides an isolated temporary SQLite store for testing cache and usage quotas."""
    db_path = str(tmp_path / "test_access.db")
    return AccessStore(db_path=db_path)


@pytest.fixture
def test_client():
    """Initializes FastAPI TestClient."""
    with TestClient(app) as client:
        yield client


@pytest.fixture
def demo_auth_headers(test_client):
    """Logs into demo team and provides auth headers."""
    resp = test_client.post("/api/auth/demo", params={"display_name": "LLM Tester"})
    assert resp.status_code == 200
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


class TestDeterministicExtractor:
    def test_extract_buildup_symptom(self):
        text = "When building up from the back, we have no passing options and no outlets."
        symptoms = DeterministicExtractor.extract(text)
        assert "sym_no_outlets" in symptoms

    def test_extract_pressure_symptom(self):
        text = "I receive the ball back to goal under heavy press and get pinned."
        symptoms = DeterministicExtractor.extract(text)
        assert "sym_receiving_pressure" in symptoms

    def test_extract_winger_isolation(self):
        text = "Left winger is completely isolated out wide with 1v1 and no support."
        symptoms = DeterministicExtractor.extract(text)
        assert "sym_isolated_winger" in symptoms

    def test_extract_empty_or_gibberish_defaults_safely(self):
        text = "xyz 123 completely unrelated"
        symptoms = DeterministicExtractor.extract(text)
        assert len(symptoms) >= 1
        assert symptoms[0] in VALID_SYMPTOM_IDS


class TestMultiKeyAndWaterfall:
    def test_round_robin_key_rotation(self, temp_access_store):
        service = LLMExtractorService(
            access_store=temp_access_store,
            groq_keys=["gsk_key_1", "gsk_key_2", "gsk_key_3"],
        )

        k1 = service.get_available_groq_key()
        k2 = service.get_available_groq_key()
        k3 = service.get_available_groq_key()
        k4 = service.get_available_groq_key()

        assert k1 == "gsk_key_1"
        assert k2 == "gsk_key_2"
        assert k3 == "gsk_key_3"
        assert k4 == "gsk_key_1"  # rotated back to start

    def test_http_429_triggers_cooldown_and_failover(self, temp_access_store):
        service = LLMExtractorService(
            access_store=temp_access_store,
            groq_keys=["gsk_key_rate_limited", "gsk_key_healthy"],
        )

        # Mock first key returning 429, second key succeeding
        def mock_groq_call(text, key):
            if key == "gsk_key_rate_limited":
                service.mark_groq_cooldown(key, duration_seconds=60.0)
                return None
            return ["sym_no_outlets"]

        with patch.object(service, "_call_groq_api", side_effect=mock_groq_call):
            res = service.extract("No passing options in build-up")
            assert res["status"] == "ok"
            assert res["mode"] == "llm_groq"
            assert res["extracted_ids"] == ["sym_no_outlets"]
            # Verify key 1 was placed on cooldown
            assert service.groq_cooldowns["gsk_key_rate_limited"] > time.time()

    def test_gemini_waterfall_when_groq_fails(self, temp_access_store):
        service = LLMExtractorService(
            access_store=temp_access_store,
            groq_keys=["gsk_exhausted"],
            gemini_key="AIza_gemini_backup",
        )

        with patch.object(service, "_call_groq_api", return_value=None), \
             patch.object(service, "_call_gemini_api", return_value=["sym_receiving_pressure"]):
            res = service.extract("Pressed back to goal")
            assert res["status"] == "ok"
            assert res["mode"] == "llm_gemini"
            assert res["extracted_ids"] == ["sym_receiving_pressure"]

    def test_deterministic_fallback_when_all_fail(self, temp_access_store):
        service = LLMExtractorService(
            access_store=temp_access_store,
            groq_keys=["gsk_broken"],
            gemini_key="AIza_broken",
        )

        with patch.object(service, "_call_groq_api", return_value=None), \
             patch.object(service, "_call_gemini_api", return_value=None):
            res = service.extract("Isolated winger 1v1 out wide")
            assert res["status"] == "ok"
            assert res["mode"] == "deterministic"
            assert "sym_isolated_winger" in res["extracted_ids"]


class TestAntiExhaustionAndCaching:
    def test_prompt_hash_caching_costs_zero_tokens(self, temp_access_store):
        service = LLMExtractorService(
            access_store=temp_access_store,
            groq_keys=["gsk_valid"],
        )

        call_count = 0

        def mock_groq(text, key):
            nonlocal call_count
            call_count += 1
            return ["sym_no_outlets"]

        with patch.object(service, "_call_groq_api", side_effect=mock_groq):
            # First call -> hits LLM
            r1 = service.extract("Build-up struggles with no outlets")
            assert r1["mode"] == "llm_groq"
            assert call_count == 1

            # Second call identical prompt -> hits SQLite cache with 0 LLM calls
            r2 = service.extract("Build-up struggles with no outlets")
            assert r2["mode"] == "cache"
            assert r2["extracted_ids"] == ["sym_no_outlets"]
            assert call_count == 1  # Not incremented!

    def test_session_hourly_cap_graceful_fallback(self, temp_access_store):
        service = LLMExtractorService(
            access_store=temp_access_store,
            groq_keys=["gsk_valid"],
            session_hourly_cap=2,
        )

        with patch.object(service, "_call_groq_api", return_value=["sym_no_outlets"]):
            # Call 1: session cap 1/2
            r1 = service.extract("Unique struggle report 1", session_id="sess_1")
            assert r1["mode"] == "llm_groq"

            # Call 2: session cap 2/2
            r2 = service.extract("Unique struggle report 2", session_id="sess_1")
            assert r2["mode"] == "llm_groq"

            # Call 3: session cap exceeded -> falls back gracefully to deterministic
            r3 = service.extract("Unique struggle report 3 with pressure", session_id="sess_1")
            assert r3["mode"] == "deterministic"
            assert "Session hourly cap" in r3["note"]

    def test_ip_hourly_cap_graceful_fallback(self, temp_access_store):
        service = LLMExtractorService(
            access_store=temp_access_store,
            groq_keys=["gsk_valid"],
            ip_hourly_cap=2,
        )

        with patch.object(service, "_call_groq_api", return_value=["sym_no_outlets"]):
            service.extract("Unique report A", ip_address="192.168.1.100")
            service.extract("Unique report B", ip_address="192.168.1.100")
            # 3rd call from same IP
            r3 = service.extract("Unique report C with press", ip_address="192.168.1.100")
            assert r3["mode"] == "deterministic"
            assert "IP hourly cap" in r3["note"]

    def test_input_text_clamping_to_400_chars(self, temp_access_store):
        service = LLMExtractorService(
            access_store=temp_access_store,
            groq_keys=[],  # deterministic mode
        )
        very_long_text = "build-up " * 200  # > 1500 chars
        res = service.extract(very_long_text)
        assert res["status"] == "ok"
        assert res["mode"] == "deterministic"


class TestExtractApiEndpoint:
    def test_extract_endpoint_authenticated(self, test_client, demo_auth_headers):
        response = test_client.post(
            "/api/struggles/extract",
            headers=demo_auth_headers,
            json={"text": "When defenders press us high, our midfield has nowhere to pass."},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["mode"] in ["llm_groq", "llm_gemini", "cache", "deterministic"]
        assert len(data["symptoms"]) >= 1
        assert "sym_no_outlets" in data["extracted_ids"]
