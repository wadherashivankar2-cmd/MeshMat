"""MeshMat Phase 12 Performance & Live Proof Verification Test Suite

Per BLUEPRINT.md Section 12:
1. Cypher query latency:
   - Pattern detection query (DETECT_TEAM_PATTERNS) < 50ms on seeded graph.
   - 7-hop traversal full path (GET_PATTERN_FULL_PATH) < 80ms on seeded graph.
2. Live proof check:
   - Add 16th player live to demo team (verifying roster exceeds 15 players).
   - Submit a new struggle report from the 16th player.
   - Verify pattern counts dynamically update in Relate.
   - Remove the 16th player and report, verifying clean state.
"""

import time
from fastapi.testclient import TestClient
import pytest

from app import queries
from app.main import app
from app.relate_client import get_relate_client
from app.services import reasoning
from seed.seed_graph import seed_database


@pytest.fixture(scope="module")
def perf_client():
    seed_database()
    with TestClient(app) as client:
        yield client


@pytest.fixture(scope="module")
def demo_auth_headers(perf_client):
    resp = perf_client.post("/api/auth/demo", params={"display_name": "Performance Tester"})
    assert resp.status_code == 200
    token = resp.json()["token"]
    return {"Authorization": f"Bearer {token}"}


class TestCypherPerformanceBenchmarks:
    def test_pattern_detection_latency_under_50ms(self):
        """Measures DETECT_TEAM_PATTERNS query execution time; must be < 50ms."""
        client = get_relate_client()
        # Warmup run
        client.execute(queries.DETECT_TEAM_PATTERNS, {"teamId": "team_demo"})

        latencies = []
        for _ in range(5):
            start = time.perf_counter()
            rows = client.execute(queries.DETECT_TEAM_PATTERNS, {"teamId": "team_demo"})
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            latencies.append(elapsed_ms)
            assert len(rows) >= 1

        avg_latency = sum(latencies) / len(latencies)
        print(f"\n[BENCHMARK] DETECT_TEAM_PATTERNS mean latency: {avg_latency:.2f}ms (target: < 50ms)")
        assert avg_latency < 50.0, f"Query too slow: {avg_latency:.2f}ms >= 50ms"

    def test_full_7hop_path_latency_under_80ms(self):
        """Measures complete 7-hop path traversal; must be < 80ms."""
        client = get_relate_client()
        # Warmup run
        client.execute(queries.GET_PATTERN_FULL_PATH, {"teamId": "team_demo", "patternId": "pat_buildup"})

        latencies = []
        for _ in range(5):
            start = time.perf_counter()
            rows = client.execute(queries.GET_PATTERN_FULL_PATH, {"teamId": "team_demo", "patternId": "pat_buildup"})
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            latencies.append(elapsed_ms)
            assert len(rows) >= 1

        avg_latency = sum(latencies) / len(latencies)
        print(f"\n[BENCHMARK] GET_PATTERN_FULL_PATH mean latency: {avg_latency:.2f}ms (target: < 80ms)")
        assert avg_latency < 80.0, f"Traversal too slow: {avg_latency:.2f}ms >= 80ms"


class TestLiveProofDynamicUpdate:
    def test_add_16th_player_and_live_pattern_update(self, perf_client, demo_auth_headers):
        """
        Live demo verification:
        1. Check baseline roster and patterns.
        2. Add a 16th player live.
        3. Submit a new struggle report from the 16th player mapped to lack of passing outlets.
        4. Re-run pattern query and verify distinct player count increments.
        5. Clean up the 16th player and report.
        """
        # 1. Baseline patterns
        pat_resp = perf_client.get("/api/intelligence/patterns", headers=demo_auth_headers)
        assert pat_resp.status_code == 200
        baseline_patterns = pat_resp.json()["patterns"]
        buildup_pat = next(p for p in baseline_patterns if p["pattern_id"] == "pat_buildup")
        baseline_player_count = buildup_pat["distinct_players"]

        # 2. Switch demo role to Coach to permit squad administration
        perf_client.post("/api/auth/demo/switch-role", headers=demo_auth_headers, json={"role": "Coach"})

        # Add 16th player live via API
        add_player_resp = perf_client.post(
            "/api/squad/players",
            headers=demo_auth_headers,
            json={
                "name": "Live Test Player 16",
                "number": 16,
                "position": "CB",
                "status": "bench",
                "playing": True,
            },
        )
        assert add_player_resp.status_code == 200
        player_16 = add_player_resp.json()["player"]
        player_16_id = player_16["id"]

        # Verify roster now exceeds 15
        roster_resp = perf_client.get("/api/squad/roster", headers=demo_auth_headers)
        assert roster_resp.status_code == 200
        assert roster_resp.json()["totalCount"] >= 16

        # 3. Submit a live struggle report from the 16th player
        report_resp = perf_client.post(
            "/api/struggles",
            headers=demo_auth_headers,
            json={
                "playerId": player_16_id,
                "symptomId": "sym_no_outlets",
                "situation": "Build-up from Back",
                "comment": "16th player cannot find passing angles",
                "visibility": "Team",
            },
        )
        assert report_resp.status_code == 200
        report_id = report_resp.json()["report"]["id"]

        # 4. Verify pattern traversal dynamically updates in Relate
        updated_pat_resp = perf_client.get("/api/intelligence/patterns", headers=demo_auth_headers)
        assert updated_pat_resp.status_code == 200
        updated_patterns = updated_pat_resp.json()["patterns"]
        updated_buildup = next(p for p in updated_patterns if p["pattern_id"] == "pat_buildup")
        assert updated_buildup["distinct_players"] == baseline_player_count + 1
        assert player_16_id in updated_buildup["player_ids"]

        # 5. Clean up live 16th player and report
        del_player_resp = perf_client.delete(f"/api/squad/players/{player_16_id}", headers=demo_auth_headers)
        assert del_player_resp.status_code == 200

        # Relate clean up report node
        relate = get_relate_client()
        relate.execute("MATCH (r:StruggleReport {id: $id}) DETACH DELETE r", {"id": report_id})

        # Final verification: counts revert back cleanly
        clean_pat_resp = perf_client.get("/api/intelligence/patterns", headers=demo_auth_headers)
        assert clean_pat_resp.status_code == 200
        clean_buildup = next(p for p in clean_pat_resp.json()["patterns"] if p["pattern_id"] == "pat_buildup")
        assert clean_buildup["distinct_players"] == baseline_player_count
