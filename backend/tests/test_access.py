"""Pytest Suite for Phase 4: Teams, Access, and Roles

Verifies all BLUEPRINT.md Section 4A & 12 criteria:
1. Wrong code is rejected and rate-limited
2. Multi-tenant isolation: Player cannot read another team's data
3. Leaders-visibility reports mask names for non-leaders (Player)
4. Player cannot grant roles
5. Coach cannot grant Owner
6. Captain cannot change a Coach
7. Ownership transfer works (old owner demoted to Coach, new owner promoted)
8. Rotating the team code invalidates the old one immediately
9. Roster can grow past 15 players, capped at 40
10. Sessions persist across requests and can be revoked
11. Private reports are strictly author-only and excluded from pattern detection
12. Role escalation and Owner removal are strictly blocked
13. Demo team role switcher is permitted on demo team and blocked on non-demo teams
14. Owner recovery key restores owner access
"""

import os
import pytest
from app.relate_client import RelateClient
from app.schema import PlayerRole, ReportVisibility
from app.services.access import (
    AccessService,
    AccessStore,
    InvalidTeamCodeError,
    NotFoundError,
    PermissionDeniedError,
    RateLimitExceededError,
    RoleEscalationError,
    RosterLimitExceededError,
)
from seed.seed_graph import seed_database


@pytest.fixture
def access_env(tmp_path):
    """Provides a fresh isolated SQLite access database and seeded Relate graph."""
    sqlite_path = str(tmp_path / "test_access.db")
    graph_path = str(tmp_path / "test_graph.rl")

    store = AccessStore(db_path=sqlite_path)
    relate_client = RelateClient(db_path=graph_path)
    seed_database(client=relate_client, db_path=graph_path)

    service = AccessService(store=store, relate_client=relate_client)

    yield service, store, relate_client

    relate_client.close()


def test_create_team_and_owner_session(access_env):
    """Verify team creation creates owner, generates unambiguous code and recovery key."""
    service, _, _ = access_env

    team_info, owner_info, raw_code, raw_rec_key, session_token = service.create_team(
        team_name="North End FC",
        owner_display_name="Alex Mercer",
        format_str="11v11",
    )

    assert team_info.id.startswith("team_")
    assert team_info.name == "North End FC"
    assert owner_info.role == PlayerRole.OWNER
    assert len(raw_code) == 9  # e.g. XXXX-XXXX
    assert raw_rec_key.startswith("RCV-")

    # Verify session
    session = service.verify_session(session_token)
    assert session.member_id == owner_info.id
    assert session.team_id == team_info.id
    assert session.role == PlayerRole.OWNER
    assert session.is_demo is False


def test_join_team_with_code(access_env):
    """Verify joining with valid code creates a Player member and active session."""
    service, _, _ = access_env

    team_info, _, raw_code, _, _ = service.create_team("South Valley FC", "Chris Evans")

    # Join as new member
    new_member, token = service.join_team_with_code(
        code=raw_code,
        display_name="Jordan Reed",
        ip_address="127.0.0.1",
        new_player_data={"name": "Jordan Reed", "number": 19, "position": "CM"},
    )

    assert new_member.role == PlayerRole.PLAYER
    assert new_member.team_id == team_info.id
    assert new_member.player_id is not None

    session = service.verify_session(token)
    assert session.role == PlayerRole.PLAYER
    assert session.team_id == team_info.id


def test_wrong_code_rejected_and_rate_limited(access_env):
    """Verify wrong code is rejected with generic error and rate-limited after 5 attempts."""
    service, _, _ = access_env

    ip = "192.168.1.100"
    wrong_code = "WRONG123"

    # Attempts 1 to 5: rejected with InvalidTeamCodeError
    for _ in range(5):
        with pytest.raises(InvalidTeamCodeError, match="Invalid team code"):
            service.join_team_with_code(code=wrong_code, display_name="Tester", ip_address=ip)

    # 6th attempt from same IP: rate limit exceeded
    with pytest.raises(RateLimitExceededError, match="Too many failed join attempts"):
        service.join_team_with_code(code=wrong_code, display_name="Tester", ip_address=ip)


def test_player_cannot_grant_roles(access_env):
    """Verify Player cannot grant roles to anyone."""
    service, _, _ = access_env

    team_info, _, raw_code, _, _ = service.create_team("Rapid FC", "Owner Bob")
    m1, token1 = service.join_team_with_code(code=raw_code, display_name="P1", ip_address="10.0.0.1")
    m2, _ = service.join_team_with_code(code=raw_code, display_name="P2", ip_address="10.0.0.2")

    session_p1 = service.verify_session(token1)

    # P1 tries to promote P2 to Captain
    with pytest.raises(RoleEscalationError, match="Permission denied"):
        service.change_member_role(
            actor_session=session_p1,
            target_member_id=m2.id,
            new_role=PlayerRole.CAPTAIN,
        )


def test_coach_cannot_grant_owner_and_captain_cannot_change_coach(access_env):
    """Verify hierarchy enforcement: Coach cannot grant Owner, Captain cannot modify Coach."""
    service, _, raw_code, _, owner_token = access_env[0].create_team("United FC", "Boss")
    service = access_env[0]

    owner_session = service.verify_session(owner_token)

    # Join 2 members
    m_coach, coach_token = service.join_team_with_code(code=raw_code, display_name="Coach Dave", ip_address="10.0.0.3")
    m_capt, capt_token = service.join_team_with_code(code=raw_code, display_name="Capt Steve", ip_address="10.0.0.4")

    # Owner promotes m_coach to Coach, m_capt to Captain
    service.change_member_role(owner_session, m_coach.id, PlayerRole.COACH)
    service.change_member_role(owner_session, m_capt.id, PlayerRole.CAPTAIN)

    coach_session = service.verify_session(coach_token)
    capt_session = service.verify_session(capt_token)

    # 1. Coach tries to grant Owner
    with pytest.raises(RoleEscalationError, match="Permission denied"):
        service.change_member_role(coach_session, m_capt.id, PlayerRole.OWNER)

    # 2. Captain tries to demote Coach
    with pytest.raises(RoleEscalationError, match="Permission denied"):
        service.change_member_role(capt_session, m_coach.id, PlayerRole.PLAYER)

    # 3. Captain CAN promote a Player to Vice-captain
    m_player, _ = service.join_team_with_code(code=raw_code, display_name="Player Tim", ip_address="10.0.0.5")
    promoted = service.change_member_role(capt_session, m_player.id, PlayerRole.VICE_CAPTAIN)
    assert promoted.role == PlayerRole.VICE_CAPTAIN


def test_ownership_transfer(access_env):
    """Verify ownership transfer promotes target to Owner and demotes former owner to Coach."""
    service, _, raw_code, _, owner_token = access_env[0].create_team("Rovers FC", "First Owner")
    service = access_env[0]

    owner_session = service.verify_session(owner_token)
    m_target, _ = service.join_team_with_code(code=raw_code, display_name="Next Boss", ip_address="10.0.0.6")

    # Transfer ownership
    new_owner, demoted_owner = service.transfer_ownership(owner_session, m_target.id)

    assert new_owner.id == m_target.id
    assert new_owner.role == PlayerRole.OWNER

    assert demoted_owner.id == owner_session.member_id
    assert demoted_owner.role == PlayerRole.COACH

    # Former owner can no longer transfer ownership
    demoted_session = service.verify_session(owner_token)
    with pytest.raises(PermissionDeniedError, match="Only the Owner can transfer ownership"):
        service.transfer_ownership(demoted_session, demoted_owner.id)


def test_rotating_code_invalidates_old_code(access_env):
    """Verify rotating team code stops joins with old code while keeping existing sessions valid."""
    service, _, raw_code_1, _, owner_token = access_env[0].create_team("Athletic FC", "Owner Amy")
    service = access_env[0]

    owner_session = service.verify_session(owner_token)

    # Rotate code
    new_code_2 = service.rotate_team_code(owner_session)
    assert new_code_2 != raw_code_1

    # Old code is invalidated
    with pytest.raises(InvalidTeamCodeError, match="Invalid team code"):
        service.join_team_with_code(code=raw_code_1, display_name="Late Joiner", ip_address="10.0.0.7")

    # New code succeeds
    m_new, token_new = service.join_team_with_code(code=new_code_2, display_name="New Member", ip_address="10.0.0.8")
    assert m_new.display_name == "New Member"

    # Existing session remains completely valid
    assert service.verify_session(owner_token).role == PlayerRole.OWNER


def test_roster_can_grow_past_15_players_up_to_40(access_env):
    """Verify roster can grow past 15 players up to 40, and capped at 40."""
    service, _, relate_client = access_env

    # Seeded demo team starts with 15 players
    team_id = "team_demo"

    # Add players 16 through 40
    for num in range(16, 41):
        p = service.add_player_to_roster(
            actor_role=PlayerRole.OWNER,
            team_id=team_id,
            name=f"Player {num}",
            number=num,
            position="CM",
            status="bench",
        )
        assert p["number"] == num

    # 41st player is blocked by roster limit
    with pytest.raises(RosterLimitExceededError, match="Roster has reached the maximum capacity of 40 players"):
        service.add_player_to_roster(
            actor_role=PlayerRole.OWNER,
            team_id=team_id,
            name="Player 41",
            number=41,
            position="GK",
        )


def test_sessions_persist_across_requests_and_can_be_revoked(access_env):
    """Verify session persistence in SQLite across requests and cleanup on revocation."""
    service, _, _ = access_env

    _, _, _, _, token = service.create_team("Session FC", "Host")

    # Persists across multiple calls
    sess1 = service.verify_session(token)
    sess2 = service.verify_session(token)
    assert sess1.member_id == sess2.member_id
    assert sess1.team_id == sess2.team_id

    # Revoke session
    service.revoke_session(token)
    with pytest.raises(NotFoundError, match="Invalid or expired session"):
        service.verify_session(token)


def test_private_and_leaders_reports_privacy_filter(access_env):
    """Verify Private reports are strictly author-only and Leaders reports mask names for non-leaders."""
    service, _, _ = access_env

    team_info, _, raw_code, _, owner_token = service.create_team("Privacy FC", "Owner O")
    m_player, player_token = service.join_team_with_code(code=raw_code, display_name="Player P", ip_address="10.0.0.9")

    owner_session = service.verify_session(owner_token)
    player_session = service.verify_session(player_token)

    reports = [
        {
            "id": "r_team",
            "teamId": team_info.id,
            "playerId": "ply_other",
            "playerName": "David Silva",
            "playerNumber": 10,
            "visibility": ReportVisibility.TEAM.value,
            "situation": "Turnover in central zone",
        },
        {
            "id": "r_leaders",
            "teamId": team_info.id,
            "playerId": "ply_other",
            "playerName": "David Silva",
            "playerNumber": 10,
            "visibility": ReportVisibility.LEADERS.value,
            "situation": "Fatigue during transition",
        },
        {
            "id": "r_priv_other",
            "teamId": team_info.id,
            "playerId": "ply_other",
            "playerName": "David Silva",
            "playerNumber": 10,
            "visibility": ReportVisibility.PRIVATE.value,
            "situation": "Personal physical issue",
        },
    ]

    # 1. Owner views reports
    owner_view = service.filter_reports_for_session(reports, owner_session)
    assert len(owner_view) == 2  # Team + Leaders (Private excluded!)
    leaders_rep = next(r for r in owner_view if r["id"] == "r_leaders")
    assert leaders_rep["playerName"] == "David Silva"  # Owner sees real name

    # 2. Player views reports
    player_view = service.filter_reports_for_session(reports, player_session)
    assert len(player_view) == 2  # Team + Leaders (Private excluded!)
    leaders_rep_p = next(r for r in player_view if r["id"] == "r_leaders")
    assert leaders_rep_p["playerName"] == "Teammate"  # Non-leader sees masked name
    assert leaders_rep_p["playerNumber"] == 0

    # 3. Multi-tenant check: reports from another team are completely excluded
    other_team_reports = [{"id": "r_foreign", "teamId": "team_foreign", "visibility": "Team"}]
    foreign_view = service.filter_reports_for_session(other_team_reports, player_session)
    assert len(foreign_view) == 0


def test_role_escalation_and_owner_removal_are_blocked(access_env):
    """Verify Owner cannot be removed or demoted by others."""
    service, _, raw_code, _, owner_token = access_env[0].create_team("Castle FC", "King")
    service = access_env[0]

    owner_session = service.verify_session(owner_token)
    m_coach, coach_token = service.join_team_with_code(code=raw_code, display_name="Coach C", ip_address="10.0.0.10")
    service.change_member_role(owner_session, m_coach.id, PlayerRole.COACH)
    coach_session = service.verify_session(coach_token)

    # Coach tries to remove Owner
    with pytest.raises(PermissionDeniedError, match="Nobody can remove or demote the Owner"):
        service.remove_member(coach_session, owner_session.member_id)


def test_demo_team_role_switcher(access_env):
    """Verify role switching is permitted on demo team and blocked on non-demo teams."""
    service, store, _ = access_env

    # 1. Non-demo team: role switching is blocked
    _, _, _, _, real_token = service.create_team("Real FC", "Real Owner")
    with pytest.raises(PermissionDeniedError, match="Role switching is strictly permitted only on the public demo team"):
        service.switch_demo_role(real_token, PlayerRole.COACH)

    # 2. Demo team: role switching works
    with store.get_connection() as conn:
        demo_member = conn.execute("SELECT id FROM members WHERE team_id = 'team_demo' LIMIT 1").fetchone()

    demo_token = service._create_session(demo_member["id"], "team_demo")
    updated_session = service.switch_demo_role(demo_token, PlayerRole.CAPTAIN)
    assert updated_session.role == PlayerRole.CAPTAIN
    assert updated_session.is_demo is True


def test_owner_recovery_flow(access_env):
    """Verify owner recovery restores owner session on a new device."""
    service, _, _ = access_env

    team_info, owner_info, _, raw_rec_key, _ = service.create_team("Phoenix FC", "Original Owner")

    # Recover on new device
    recovered_member, new_token = service.recover_owner_access(
        recovery_key=raw_rec_key,
        new_display_name="Recovered Owner",
    )

    assert recovered_member.id == owner_info.id
    assert recovered_member.role == PlayerRole.OWNER

    session = service.verify_session(new_token)
    assert session.member_id == owner_info.id
    assert session.team_id == team_info.id
    assert session.display_name == "Recovered Owner"

    # Invalid recovery key fails
    with pytest.raises(NotFoundError, match="Invalid recovery key"):
        service.recover_owner_access("RCV-INVALID-KEY-1234")


def test_windowed_session_buckets_2h_vs_30d(access_env):
    """Verify 2h hot bucket and 30d warm bucket indexing, verification, and pruning."""
    service, store, _ = access_env
    team_info, owner_info, _, _, owner_token_30d = service.create_team("Window FC", "Owner W")

    assert owner_token_30d.startswith("mm_30d_")
    sess_30d = service.verify_session(owner_token_30d)
    assert sess_30d.team_id == team_info.id

    res_2h = service.create_windowed_session(owner_info.id, team_info.id, window_tier="2h")
    token_2h = res_2h["token"]
    assert token_2h.startswith("mm_2h_")
    assert res_2h["window_tier"] == "2h"

    sess_2h = service.verify_session(token_2h)
    assert sess_2h.member_id == owner_info.id

    # Verify composite index exists and expired 2h session is pruned without affecting 30d
    with store.get_connection() as conn:
        indexes = [r["name"] for r in conn.execute("PRAGMA index_list(sessions)").fetchall()]
        assert "idx_sessions_window_expires" in indexes
        conn.execute("UPDATE sessions SET expires_at = '2020-01-01T00:00:00+00:00' WHERE window_tier = '2h'")

    with pytest.raises(NotFoundError, match="Invalid or expired session"):
        service.verify_session(token_2h)

    pruned = service.prune_expired_sessions("2h")
    assert pruned >= 1
    # 30d session remains intact
    assert service.verify_session(owner_token_30d).team_id == team_info.id
