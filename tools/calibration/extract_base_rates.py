"""Extract empirical pass and shot base rates with 95% Wilson intervals from StatsBomb open data.

Attribution: Data provided by StatsBomb (https://github.com/statsbomb/open-data).
"""

import glob
import json
import math
from pathlib import Path
import pandas as pd

ATTRIBUTION_TEXT = (
    "Data provided by StatsBomb Open Data (https://github.com/statsbomb/open-data). "
    "Per StatsBomb Terms & Conditions, published analyses must credit StatsBomb as the "
    "data source and display the StatsBomb logo."
)

RAW_EVENTS_DIR = Path(__file__).resolve().parent / "raw" / "events"
OUT_PATH = Path(__file__).resolve().parent / "output" / "base_rates.json"

SB_LEN = 120.0
SB_WID = 80.0
PITCH_LEN = 105.0
PITCH_WID = 68.0
HALF_GOAL = 7.32 / 2.0
Z_95 = 1.959963984540054


def to_metres(loc: list[float]) -> tuple[float, float]:
    return loc[0] * (PITCH_LEN / SB_LEN), loc[1] * (PITCH_WID / SB_WID)


def wilson_ci(k: int, n: int) -> dict:
    if n == 0:
        return {"n": 0, "k": 0, "rate": 0.0, "ci_low": 0.0, "ci_high": 0.0}
    p = k / n
    z2 = Z_95 * Z_95
    denom = 1.0 + z2 / n
    center = (p + z2 / (2.0 * n)) / denom
    half = (Z_95 * math.sqrt((p * (1.0 - p) + z2 / (4.0 * n)) / n)) / denom
    return {
        "n": int(n),
        "k": int(k),
        "rate": round(p, 6),
        "ci_low": round(max(0.0, center - half), 6),
        "ci_high": round(min(1.0, center + half), 6),
    }


def pass_dist_bucket(d: float) -> str:
    if d < 10.0:
        return "0-10m"
    if d < 20.0:
        return "10-20m"
    if d < 30.0:
        return "20-30m"
    if d < 40.0:
        return "30-40m"
    return "40+m"


def pitch_third(x_m: float) -> str:
    if x_m < 35.0:
        return "own_third"
    if x_m < 70.0:
        return "mid_third"
    return "att_third"


def shot_dist_bucket(d: float) -> str:
    if d < 10.0:
        return "0-10m"
    if d < 18.0:
        return "10-18m"
    if d < 25.0:
        return "18-25m"
    return "25+m"


def fk_dist_bucket(d: float) -> str:
    if d < 20.0:
        return "0-20m"
    if d < 25.0:
        return "20-25m"
    if d < 30.0:
        return "25-30m"
    return "30+m"


def shot_angle_deg(x_m: float, y_m: float) -> float:
    dx = max(0.5, PITCH_LEN - x_m)
    dy_top = (PITCH_WID / 2.0 - HALF_GOAL) - y_m
    dy_bot = (PITCH_WID / 2.0 + HALF_GOAL) - y_m
    a1 = math.atan2(dy_top, dx)
    a2 = math.atan2(dy_bot, dx)
    return math.degrees(abs(a2 - a1))


def shot_angle_bucket(deg: float) -> str:
    if deg < 10.0:
        return "0-10deg"
    if deg < 20.0:
        return "10-20deg"
    return "20+deg"


def group_wilson(df: pd.DataFrame, col: str, order: list[str] | None = None) -> dict:
    out = {}
    keys = order if order is not None else sorted(df[col].unique().tolist())
    for key in keys:
        sub = df[df[col] == key]
        out[key] = wilson_ci(int(sub["success"].sum()), len(sub))
    return out


def main() -> None:
    files = sorted(glob.glob(str(RAW_EVENTS_DIR / "*.json")))
    if not files:
        raise RuntimeError(f"No event files found in {RAW_EVENTS_DIR}")

    pass_rows = []
    shot_rows = []

    for fpath in files:
        events = json.loads(Path(fpath).read_text(encoding="utf-8"))
        for ev in events:
            period = ev.get("period", 1)
            if period >= 5:
                continue
            ev_type = ev.get("type", {}).get("name")
            loc = ev.get("location")
            if not loc or len(loc) < 2:
                continue
            x_m, y_m = to_metres(loc)
            under_pressure = bool(ev.get("under_pressure", False))

            if ev_type == "Pass":
                p = ev.get("pass", {})
                ptype = p.get("type", {}).get("name")
                if ptype == "Throw-in":
                    continue
                outcome = p.get("outcome", {}).get("name")
                if outcome in ("Injury Clearance", "Unknown"):
                    continue
                end_loc = p.get("end_location")
                if not end_loc or len(end_loc) < 2:
                    continue
                ex_m, ey_m = to_metres(end_loc)
                dist_m = math.hypot(ex_m - x_m, ey_m - y_m)
                success = 1 if outcome is None else 0
                pass_rows.append({
                    "dist_m": dist_m,
                    "dist_bucket": pass_dist_bucket(dist_m),
                    "through_ball": bool(p.get("through_ball", False)),
                    "cross": bool(p.get("cross", False)),
                    "third": pitch_third(x_m),
                    "under_pressure": under_pressure,
                    "success": success,
                })

            elif ev_type == "Shot":
                s = ev.get("shot", {})
                stype = s.get("type", {}).get("name", "Open Play")
                outcome = s.get("outcome", {}).get("name", "")
                goal = 1 if outcome == "Goal" else 0
                dist_m = math.hypot(PITCH_LEN - x_m, (PITCH_WID / 2.0) - y_m)
                ang_deg = shot_angle_deg(x_m, y_m)
                body = s.get("body_part", {}).get("name", "")
                if body == "Head":
                    body_cat = "head"
                elif body in ("Right Foot", "Left Foot"):
                    body_cat = "foot"
                else:
                    body_cat = "other"

                shot_rows.append({
                    "shot_type": stype,
                    "dist_m": dist_m,
                    "dist_bucket": shot_dist_bucket(dist_m),
                    "fk_dist_bucket": fk_dist_bucket(dist_m),
                    "angle_deg": ang_deg,
                    "angle_bucket": shot_angle_bucket(ang_deg),
                    "body_cat": body_cat,
                    "success": goal,
                })

    pass_df = pd.DataFrame(pass_rows)
    shot_df = pd.DataFrame(shot_rows)

    open_shots = shot_df[~shot_df["shot_type"].isin(["Penalty", "Free Kick"])]
    penalties = shot_df[shot_df["shot_type"] == "Penalty"]
    free_kicks = shot_df[shot_df["shot_type"] == "Free Kick"]
    head_foot = open_shots[open_shots["body_cat"].isin(["head", "foot"])]

    result = {
        "attribution": ATTRIBUTION_TEXT,
        "source": "StatsBomb Open Data (WC 2022, WC 2018, Euro 2024, Euro 2020, 1. Bundesliga 2023/24)",
        "matches": len(files),
        "pitch_metres": {"length": PITCH_LEN, "width": PITCH_WID},
        "passes": {
            "overall": wilson_ci(int(pass_df["success"].sum()), len(pass_df)),
            "by_distance": group_wilson(
                pass_df, "dist_bucket", ["0-10m", "10-20m", "20-30m", "30-40m", "40+m"]
            ),
            "by_technique": {
                "through_ball": wilson_ci(
                    int(pass_df[pass_df["through_ball"]]["success"].sum()),
                    int(pass_df["through_ball"].sum()),
                ),
                "cross": wilson_ci(
                    int(pass_df[pass_df["cross"]]["success"].sum()),
                    int(pass_df["cross"].sum()),
                ),
            },
            "by_third": group_wilson(
                pass_df, "third", ["own_third", "mid_third", "att_third"]
            ),
            "by_pressure": {
                "under_pressure": wilson_ci(
                    int(pass_df[pass_df["under_pressure"]]["success"].sum()),
                    int(pass_df["under_pressure"].sum()),
                ),
                "not_under_pressure": wilson_ci(
                    int(pass_df[~pass_df["under_pressure"]]["success"].sum()),
                    int((~pass_df["under_pressure"]).sum()),
                ),
            },
            "long_over_35m": wilson_ci(
                int(pass_df[pass_df["dist_m"] > 35.0]["success"].sum()),
                int((pass_df["dist_m"] > 35.0).sum()),
            ),
        },
        "shots": {
            "non_penalty_non_fk_overall": wilson_ci(
                int(open_shots["success"].sum()), len(open_shots)
            ),
            "by_distance": group_wilson(
                open_shots, "dist_bucket", ["0-10m", "10-18m", "18-25m", "25+m"]
            ),
            "by_angle": group_wilson(
                open_shots, "angle_bucket", ["0-10deg", "10-20deg", "20+deg"]
            ),
            "by_body_part": group_wilson(head_foot, "body_cat", ["foot", "head"]),
            "penalties": wilson_ci(int(penalties["success"].sum()), len(penalties)),
            "free_kicks_overall": wilson_ci(
                int(free_kicks["success"].sum()), len(free_kicks)
            ),
            "free_kicks_by_distance": group_wilson(
                free_kicks, "fk_dist_bucket", ["0-20m", "20-25m", "25-30m", "30+m"]
            ),
        },
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_PATH} ({len(pass_df)} passes, {len(shot_df)} shots)")


if __name__ == "__main__":
    main()
