"""MeshMat Zero-Cost Abuse-Proof Tactical LLM Extractor

Per BLUEPRINT.md Section 11 & Phase 11 Requirements:
- Multi-Key Load Balancer & Provider Waterfall:
  - Round-robin rotation across comma-separated GROQ_API_KEYS with automatic 60s cooldown on HTTP 429.
  - Optional GEMINI_API_KEY as secondary waterfall provider.
  - Seamless automatic fallback to deterministic rule-based extractor when no keys configured, rate-limited, or errored.
- Anti-Exhaustion & Anti-Spam Guardrails in SQLite (data/access.db):
  - Clamps user input text to 400 characters and max_tokens to 180.
  - Caches normalized prompt SHA-256 hashes so duplicate/spam requests cost 0 tokens.
  - Enforces per-session (LLM_SESSION_HOURLY_CAP=5), per-client-IP (10/hr), and global daily (LLM_DAILY_CAP=250) caps.
  - When quotas are hit, gracefully falls back to deterministic extraction without throwing errors.
- Observability: Exposes extraction mode ('llm_groq', 'llm_gemini', 'cache', or 'deterministic') in response metadata.
"""

import hashlib
import json
import os
import re
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

import httpx

from app.services.access import AccessStore, DEFAULT_DB_PATH, get_access_store

# Attempt to load .env from backend directory
try:
    from dotenv import load_dotenv
    _env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.env"))
    if os.path.exists(_env_path):
        load_dotenv(_env_path)
except ImportError:
    pass


# Fixed tactical symptoms taxonomy (14 symptoms) per seed/data/symptoms.json
TAXONOMY_SYMPTOMS: List[Dict[str, str]] = [
    {"id": "sym_no_outlets", "name": "Lack of passing outlets in build-up", "category": "Tactical"},
    {"id": "sym_receiving_pressure", "name": "Receiving back-to-goal under heavy pressure", "category": "Tactical"},
    {"id": "sym_isolated_winger", "name": "Wide player isolation and lack of support", "category": "Positioning"},
    {"id": "sym_central_congestion", "name": "Central midfield crowding and blocked lanes", "category": "Tactical"},
    {"id": "sym_space_behind_cb", "name": "Large unmonitored space behind centre-backs", "category": "Defensive"},
    {"id": "sym_slow_switch", "name": "Slow switch of play allowing defense to shift", "category": "Tactical"},
    {"id": "sym_disjointed_press", "name": "Disjointed pressing lines bypassed easily", "category": "Defensive"},
    {"id": "sym_box_vacant", "name": "Penalty box unoccupied during crosses", "category": "Attacking"},
    {"id": "sym_rushed_finishing", "name": "Rushed final shot under pressure", "category": "Attacking"},
    {"id": "sym_isolated_striker", "name": "Striker disconnected from midfield support", "category": "Positioning"},
    {"id": "sym_fullback_overload", "name": "Fullback caught in 2v1 situations out wide", "category": "Defensive"},
    {"id": "sym_turnover_rest_def", "name": "Turnovers conceded with no rest-defense shape", "category": "Defensive"},
    {"id": "sym_second_ball_loss", "name": "Second balls lost in defensive transition", "category": "Physical"},
    {"id": "sym_late_recovery_runs", "name": "Late recovery tracking in transition", "category": "Physical"},
]

VALID_SYMPTOM_IDS: Set[str] = {s["id"] for s in TAXONOMY_SYMPTOMS}
SYMPTOM_MAP: Dict[str, Dict[str, str]] = {s["id"]: s for s in TAXONOMY_SYMPTOMS}

# Keyword rules for deterministic extractor fallback
DETERMINISTIC_RULES: List[Tuple[str, List[str]]] = [
    ("sym_no_outlets", [
        "outlet", "outlets", "build-up", "buildup", "pass option", "passing option",
        "nowhere to pass", "no pass", "passing lane", "stuck", "cannot pass", "passing options"
    ]),
    ("sym_receiving_pressure", [
        "pressure", "back to goal", "heavy press", "rushed", "pinned", "tight mark",
        "under pressure", "pressed instantly", "crowded"
    ]),
    ("sym_isolated_winger", [
        "winger", "isolated", "out wide", "touchline", "alone on the wing", "1v1",
        "no support wide", "flank", "isolation"
    ]),
    ("sym_central_congestion", [
        "congested", "congestion", "crowded", "traffic", "central lane", "blocked central",
        "middle blocked", "too narrow"
    ]),
    ("sym_space_behind_cb", [
        "space behind", "behind centre", "behind cb", "high line", "ball over the top",
        "counter behind", "caught out"
    ]),
    ("sym_slow_switch", [
        "slow switch", "switch of play", "diagonal", "shift across", "switch slowly",
        "diagonal pass", "switch sides"
    ]),
    ("sym_disjointed_press", [
        "disjointed", "press broken", "bypassed easily", "pressing line", "gaps in press",
        "press bypassed", "late press"
    ]),
    ("sym_box_vacant", [
        "box empty", "vacant", "cross into empty", "nobody in the box", "crosses",
        "unoccupied", "empty penalty box"
    ]),
    ("sym_rushed_finishing", [
        "rushed shot", "finishing", "skied", "missed chance", "no composure",
        "rushed finish", "fluffed"
    ]),
    ("sym_isolated_striker", [
        "isolated striker", "striker alone", "disconnected striker", "no service to striker",
        "striker feed"
    ]),
    ("sym_fullback_overload", [
        "2v1", "overload wide", "fullback exposed", "left back exposed", "right back exposed",
        "doubled up", "overloaded"
    ]),
    ("sym_turnover_rest_def", [
        "rest defense", "counter attack", "turnover", "caught on counter", "transition defence",
        "counter-attack"
    ]),
    ("sym_second_ball_loss", [
        "second ball", "loose ball", "aerial duel", "drop ball", "lost duel", "second balls"
    ]),
    ("sym_late_recovery_runs", [
        "tracking back", "recovery run", "late track", "didn't track", "tired legs",
        "failed to track", "recovering"
    ]),
]


class DeterministicExtractor:
    """Rule-based extractor guaranteeing zero token cost and 100% deterministic reliability."""

    @staticmethod
    def extract(text: str) -> List[str]:
        lower_text = text.lower()
        scored: List[Tuple[str, int]] = []

        for sym_id, keywords in DETERMINISTIC_RULES:
            score = 0
            for kw in keywords:
                if kw in lower_text:
                    score += 1
            if score > 0:
                scored.append((sym_id, score))

        # Sort by match score descending
        scored.sort(key=lambda x: x[1], reverse=True)

        matched_ids = [s[0] for s in scored[:3]]
        # If no keywords matched, default to the most frequent build-up difficulty
        if not matched_ids:
            matched_ids = ["sym_no_outlets"]

        return matched_ids


class LLMExtractorService:
    """
    Abuse-proof LLM extraction service managing:
    - Multi-key Groq round-robin rotation with 60s cooldown on 429
    - Gemini waterfall secondary provider
    - SQLite prompt hash caching and rate-limit guardrails
    - Seamless deterministic fallback
    """

    def __init__(
        self,
        access_store: Optional[AccessStore] = None,
        groq_keys: Optional[List[str]] = None,
        gemini_key: Optional[str] = None,
        daily_cap: Optional[int] = None,
        session_hourly_cap: Optional[int] = None,
        ip_hourly_cap: Optional[int] = None,
    ):
        self.access_store = access_store or get_access_store()

        # Parse Groq keys (comma-separated support)
        if groq_keys is not None:
            self.groq_keys = [k.strip() for k in groq_keys if k.strip()]
        else:
            raw_groq = os.getenv("GROQ_API_KEYS", "") or os.getenv("GROQ_API_KEY", "")
            self.groq_keys = [k.strip() for k in raw_groq.split(",") if k.strip()]

        # Secondary Gemini key
        self.gemini_key = (
            gemini_key
            if gemini_key is not None
            else os.getenv("GEMINI_API_KEY", "").strip() or None
        )

        # Quotas
        self.daily_cap = daily_cap if daily_cap is not None else int(os.getenv("LLM_DAILY_CAP", "250"))
        self.session_hourly_cap = session_hourly_cap if session_hourly_cap is not None else int(os.getenv("LLM_SESSION_HOURLY_CAP", "5"))
        self.ip_hourly_cap = ip_hourly_cap if ip_hourly_cap is not None else int(os.getenv("LLM_IP_HOURLY_CAP", "10"))

        # Key rotation & cooldown tracking
        self.current_groq_index = 0
        self.groq_cooldowns: Dict[str, float] = {}

    def get_available_groq_key(self) -> Optional[str]:
        """Returns the next non-cooldown Groq API key in round-robin order."""
        if not self.groq_keys:
            return None

        now = time.time()
        n_keys = len(self.groq_keys)

        for _ in range(n_keys):
            idx = self.current_groq_index
            self.current_groq_index = (self.current_groq_index + 1) % n_keys
            key = self.groq_keys[idx]

            cooldown_until = self.groq_cooldowns.get(key, 0.0)
            if now >= cooldown_until:
                return key

        return None

    def mark_groq_cooldown(self, key: str, duration_seconds: float = 60.0) -> None:
        """Sets a 60-second cooldown on a key that returned HTTP 429."""
        self.groq_cooldowns[key] = time.time() + duration_seconds

    # --- SQLite Cache & Quota Management ---

    def get_cached_result(self, prompt_hash: str) -> Optional[List[str]]:
        """Checks SQLite for a cached extraction result by SHA-256 hash."""
        with self.access_store.get_connection() as conn:
            row = conn.execute(
                "SELECT extracted_json FROM llm_cache WHERE prompt_hash = ?",
                (prompt_hash,),
            ).fetchone()
            if row:
                try:
                    data = json.loads(row["extracted_json"])
                    if isinstance(data, list):
                        return [s for s in data if s in VALID_SYMPTOM_IDS]
                except Exception:
                    pass
        return None

    def save_cached_result(self, prompt_hash: str, symptoms: List[str]) -> None:
        """Saves validated symptom IDs to SQLite cache."""
        now = datetime.now(timezone.utc).isoformat()
        with self.access_store.get_connection() as conn:
            conn.execute(
                "INSERT OR REPLACE INTO llm_cache (prompt_hash, extracted_json, created_at) VALUES (?, ?, ?)",
                (prompt_hash, json.dumps(symptoms), now),
            )

    def check_and_consume_quota(
        self, session_id: Optional[str], ip_address: Optional[str], provider: str
    ) -> Tuple[bool, str]:
        """
        Validates whether session, IP, and daily global caps permit an LLM call.
        Returns (allowed: bool, reason: str). If allowed, records the usage.
        """
        now = datetime.now(timezone.utc)
        one_hour_ago = (now - timedelta(hours=1)).isoformat()
        one_day_ago = (now - timedelta(days=1)).isoformat()

        with self.access_store.get_connection() as conn:
            # 1. Global Daily Cap check
            daily_count = conn.execute(
                "SELECT count(*) FROM llm_usage WHERE created_at > ?",
                (one_day_ago,),
            ).fetchone()[0]
            if daily_count >= self.daily_cap:
                return False, f"Global daily cap of {self.daily_cap} reached"

            # 2. Session Hourly Cap check
            if session_id:
                session_count = conn.execute(
                    "SELECT count(*) FROM llm_usage WHERE session_id = ? AND created_at > ?",
                    (session_id, one_hour_ago),
                ).fetchone()[0]
                if session_count >= self.session_hourly_cap:
                    return False, f"Session hourly cap of {self.session_hourly_cap} reached"

            # 3. IP Hourly Cap check
            if ip_address:
                ip_count = conn.execute(
                    "SELECT count(*) FROM llm_usage WHERE ip_address = ? AND created_at > ?",
                    (ip_address, one_hour_ago),
                ).fetchone()[0]
                if ip_count >= self.ip_hourly_cap:
                    return False, f"IP hourly cap of {self.ip_hourly_cap} reached"

            # Quota allowed: record usage
            conn.execute(
                "INSERT INTO llm_usage (session_id, ip_address, provider, created_at) VALUES (?, ?, ?, ?)",
                (session_id or "anonymous", ip_address or "unknown", provider, now.isoformat()),
            )

        return True, "Quota verified"

    # --- Provider API Invocation ---

    def _call_groq_api(self, text: str, key: str) -> Optional[List[str]]:
        """Makes an HTTP call to Groq API with 180 token cap and strict JSON schema."""
        prompt_instruction = (
            "You are a football tactical analyst. Identify up to 3 symptom IDs from this fixed taxonomy "
            "that match the player's struggle report:\n"
            + json.dumps(TAXONOMY_SYMPTOMS)
            + "\nReturn strictly JSON: {\"symptoms\": [\"sym_id\", ...]}"
        )

        payload = {
            "model": "llama-3.1-8b-instant",
            "messages": [
                {"role": "system", "content": prompt_instruction},
                {"role": "user", "content": text},
            ],
            "response_format": {"type": "json_object"},
            "max_tokens": 180,
            "temperature": 0.1,
        }

        try:
            with httpx.Client(timeout=6.0) as client:
                res = client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {key}",
                        "Content-Type": "application/json",
                    },
                    json=payload,
                )

                if res.status_code == 429:
                    self.mark_groq_cooldown(key, duration_seconds=60.0)
                    return None

                if res.status_code != 200:
                    return None

                data = res.json()
                content = data["choices"][0]["message"]["content"]
                parsed = json.loads(content)
                raw_symptoms = parsed.get("symptoms", [])

                if isinstance(raw_symptoms, list):
                    valid = [s for s in raw_symptoms if s in VALID_SYMPTOM_IDS]
                    return valid[:3] if valid else None
        except Exception:
            return None

        return None

    def _call_gemini_api(self, text: str, key: str) -> Optional[List[str]]:
        """Makes an HTTP call to Gemini API as secondary waterfall provider."""
        prompt_instruction = (
            "You are a football tactical analyst. Identify up to 3 symptom IDs from this fixed taxonomy "
            "that match the player's struggle report:\n"
            + json.dumps(TAXONOMY_SYMPTOMS)
            + "\nReturn strictly JSON: {\"symptoms\": [\"sym_id\", ...]}"
            + f"\n\nPlayer Report: {text}"
        )

        payload = {
            "contents": [
                {"parts": [{"text": prompt_instruction}]}
            ],
            "generationConfig": {
                "response_mime_type": "application/json",
                "max_output_tokens": 180,
                "temperature": 0.1,
            },
        }

        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={key}"

        try:
            with httpx.Client(timeout=6.0) as client:
                res = client.post(url, headers={"Content-Type": "application/json"}, json=payload)
                if res.status_code != 200:
                    return None

                data = res.json()
                content = data["candidates"][0]["content"]["parts"][0]["text"]
                parsed = json.loads(content)
                raw_symptoms = parsed.get("symptoms", [])

                if isinstance(raw_symptoms, list):
                    valid = [s for s in raw_symptoms if s in VALID_SYMPTOM_IDS]
                    return valid[:3] if valid else None
        except Exception:
            return None

        return None

    # --- Main Extraction Pipeline ---

    def extract(
        self,
        text: str,
        session_id: Optional[str] = None,
        ip_address: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Executes the abuse-proof waterfall extraction:
        1. Clamp text to 400 chars.
        2. Check prompt hash cache in SQLite.
        3. Check quota guardrails (session, IP, daily); fallback to deterministic if exceeded.
        4. Primary: Try Groq API keys with round-robin and 429 cooldown.
        5. Secondary: Try Gemini API key.
        6. Fallback: Run deterministic keyword extractor.
        """
        clean_text = text[:400].strip()
        if not clean_text:
            return {
                "status": "ok",
                "mode": "deterministic",
                "symptoms": [SYMPTOM_MAP["sym_no_outlets"]],
                "extracted_ids": ["sym_no_outlets"],
                "note": "Empty input; default symptom assigned.",
            }

        # Compute normalized SHA-256 hash
        prompt_hash = hashlib.sha256(clean_text.lower().encode("utf-8")).hexdigest()

        # Step 1: Check SQLite Cache (0 tokens, instant response)
        cached_ids = self.get_cached_result(prompt_hash)
        if cached_ids:
            return {
                "status": "ok",
                "mode": "cache",
                "symptoms": [SYMPTOM_MAP[sid] for sid in cached_ids if sid in SYMPTOM_MAP],
                "extracted_ids": cached_ids,
                "note": "Instant SQLite cache hit (0 tokens consumed).",
            }

        # Step 2: Quota & Throttling Guardrails Check
        allowed, reason = self.check_and_consume_quota(session_id, ip_address, provider="llm")
        if not allowed:
            # Gracefully fallback to deterministic extraction without throwing an error
            fallback_ids = DeterministicExtractor.extract(clean_text)
            return {
                "status": "ok",
                "mode": "deterministic",
                "symptoms": [SYMPTOM_MAP[sid] for sid in fallback_ids if sid in SYMPTOM_MAP],
                "extracted_ids": fallback_ids,
                "note": f"Deterministic fallback: {reason}.",
            }

        # Step 3: Primary Provider - Groq Key Rotation
        groq_attempts = len(self.groq_keys)
        for _ in range(groq_attempts):
            key = self.get_available_groq_key()
            if not key:
                break

            result_ids = self._call_groq_api(clean_text, key)
            if result_ids:
                self.save_cached_result(prompt_hash, result_ids)
                return {
                    "status": "ok",
                    "mode": "llm_groq",
                    "symptoms": [SYMPTOM_MAP[sid] for sid in result_ids if sid in SYMPTOM_MAP],
                    "extracted_ids": result_ids,
                    "note": "Extracted via Groq LLM (llama-3.1-8b-instant).",
                }

        # Step 4: Secondary Provider - Gemini Waterfall
        if self.gemini_key:
            gemini_result_ids = self._call_gemini_api(clean_text, self.gemini_key)
            if gemini_result_ids:
                self.save_cached_result(prompt_hash, gemini_result_ids)
                return {
                    "status": "ok",
                    "mode": "llm_gemini",
                    "symptoms": [SYMPTOM_MAP[sid] for sid in gemini_result_ids if sid in SYMPTOM_MAP],
                    "extracted_ids": gemini_result_ids,
                    "note": "Extracted via Gemini LLM (gemini-1.5-flash).",
                }

        # Step 5: Final Fallback - Deterministic Rule Extractor
        fallback_ids = DeterministicExtractor.extract(clean_text)
        return {
            "status": "ok",
            "mode": "deterministic",
            "symptoms": [SYMPTOM_MAP[sid] for sid in fallback_ids if sid in SYMPTOM_MAP],
            "extracted_ids": fallback_ids,
            "note": "Deterministic rule-based extraction (offline / fallback mode).",
        }


# Singleton accessor
_extractor_instance: Optional[LLMExtractorService] = None


def get_extractor_service() -> LLMExtractorService:
    global _extractor_instance
    if _extractor_instance is None:
        _extractor_instance = LLMExtractorService()
    return _extractor_instance
