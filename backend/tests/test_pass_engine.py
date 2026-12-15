from app.tactical_ml import (
    evaluate_tactical_pass_completion,
    resolve_tactical_pass_outcome,
)


def _base_passer(**overrides):
    p = {
        "id": "p1",
        "name": "Passer",
        "position": "CM",
        "x": 40.0,
        "y": 50.0,
        "passing": 75,
        "vision": 75,
        "composure": 75,
        "technique": 75,
    }
    p.update(overrides)
    return p


def _base_receiver(**overrides):
    r = {
        "id": "p2",
        "name": "Receiver",
        "position": "AM",
        "x": 58.0,
        "y": 50.0,
        "firstTouch": 75,
        "offBallMovement": 75,
        "positioning": 75,
    }
    r.update(overrides)
    return r


def test_over_50_percent_pass_always_completes():
    assert resolve_tactical_pass_outcome(0.51, roll=0.99) == "completed"
    assert resolve_tactical_pass_outcome(0.78, roll=0.95) == "completed"
    assert resolve_tactical_pass_outcome(0.45, roll=0.80) == "intercepted"
    assert resolve_tactical_pass_outcome(0.45, roll=0.20) == "completed"


def test_pass_probability_responds_monotonically_to_tactical_factors():
    passer = _base_passer()
    receiver = _base_receiver()
    opponents = []

    low_passer = evaluate_tactical_pass_completion(
        _base_passer(passing=45, vision=45, composure=45, technique=45),
        receiver,
        opponents,
    )
    high_passer = evaluate_tactical_pass_completion(
        _base_passer(passing=92, vision=92, composure=92, technique=92),
        receiver,
        opponents,
    )
    assert high_passer > low_passer

    low_recv = evaluate_tactical_pass_completion(
        passer,
        _base_receiver(firstTouch=45, offBallMovement=45, positioning=45),
        opponents,
    )
    high_recv = evaluate_tactical_pass_completion(
        passer,
        _base_receiver(firstTouch=92, offBallMovement=92, positioning=92),
        opponents,
    )
    assert high_recv > low_recv

    safe_prob = evaluate_tactical_pass_completion(passer, receiver, opponents, pass_risk="safe")
    high_risk_prob = evaluate_tactical_pass_completion(passer, receiver, opponents, pass_risk="high")
    assert safe_prob > high_risk_prob

    ctrl_tempo = evaluate_tactical_pass_completion(passer, receiver, opponents, tempo="controlled")
    high_tempo = evaluate_tactical_pass_completion(passer, receiver, opponents, tempo="high")
    assert ctrl_tempo > high_tempo

    open_prob = evaluate_tactical_pass_completion(passer, receiver, [])
    screened_prob = evaluate_tactical_pass_completion(
        passer,
        receiver,
        [
            {"id": "d1", "position": "DM", "x": 49.0, "y": 50.0, "interceptions": 85},
            {"id": "d2", "position": "CB", "x": 52.0, "y": 51.0, "interceptions": 85},
        ],
        pass_risk="high",
    )
    assert open_prob > 0.65
    assert screened_prob < open_prob
