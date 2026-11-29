"""Two-fold holdout validation across downloaded StatsBomb competitions.

Fold A: World Cup 2018 (43_3) + World Cup 2022 (43_106) + Euro 2020 (55_43)
Fold B: Euro 2024 (55_282) + 1. Bundesliga 2023/24 (9_281)

Refits anchors on one fold with fit.py, evaluates on the held-out fold with compare.ts
at the Professional (Strong) preset, then swaps. Restores the shipped full-data config.ts.
"""

import json
import math
from pathlib import Path
import pandas as pd
import extract_base_rates as ebr
import fit as fitter

ROOT = Path(__file__).resolve().parents[2]
RAW_MATCHES_DIR = Path(__file__).resolve().parent / "raw" / "matches"
RAW_EVENTS_DIR = Path(__file__).resolve().parent / "raw" / "events"
OUT_DIR = Path(__file__).resolve().parent / "output"
CONFIG_PATH = ROOT / "frontend" / "lib" / "engine" / "config.ts"

FOLD_A_FILES = ["43_3.json", "43_106.json", "55_43.json"]
FOLD_B_FILES = ["55_282.json", "9_281.json"]


def load_match_ids(match_files: list[str]) -> list[int]:
    ids: list[int] = []
    for fname in match_files:
        data = json.loads((RAW_MATCHES_DIR / fname).read_text(encoding="utf-8"))
        for m in data:
            ids.append(int(m["match_id"]))
    return sorted(set(ids))


def extract_fold(match_ids: list[int], label: str, out_path: Path) -> dict:
    pass_rows = []
    shot_rows = []
    for mid in match_ids:
        fpath = RAW_EVENTS_DIR / f"{mid}.json"
        if not fpath.exists():
            continue
        events = json.loads(fpath.read_text(encoding="utf-8"))
        for ev in events:
            if ev.get("period", 1) >= 5:
                continue
            ev_type = ev.get("type", {}).get("name")
            loc = ev.get("location")
            if not loc or len(loc) < 2:
                continue
            x_m, y_m = ebr.to_metres(loc)
            under_pressure = bool(ev.get("under_pressure", False))
            if ev_type == "Pass":
                p = ev.get("pass", {})
                if p.get("type", {}).get("name") == "Throw-in":
                    continue
                outcome = p.get("outcome", {}).get("name")
                if outcome in ("Injury Clearance", "Unknown"):
                    continue
                end_loc = p.get("end_location")
                if not end_loc or len(end_loc) < 2:
                    continue
                ex_m, ey_m = ebr.to_metres(end_loc)
                dist_m = math.hypot(ex_m - x_m, ey_m - y_m)
                pass_rows.append({
                    "dist_m": dist_m,
                    "dist_bucket": ebr.pass_dist_bucket(dist_m),
                    "through_ball": bool(p.get("through_ball", False)),
                    "cross": bool(p.get("cross", False)),
                    "third": ebr.pitch_third(x_m),
                    "under_pressure": under_pressure,
                    "success": 1 if outcome is None else 0,
                })
            elif ev_type == "Shot":
                s = ev.get("shot", {})
                stype = s.get("type", {}).get("name", "Open Play")
                outcome = s.get("outcome", {}).get("name", "")
                dist_m = math.hypot(ebr.PITCH_LEN - x_m, (ebr.PITCH_WID / 2.0) - y_m)
                ang_deg = ebr.shot_angle_deg(x_m, y_m)
                body = s.get("body_part", {}).get("name", "")
                body_cat = "head" if body == "Head" else ("foot" if body in ("Right Foot", "Left Foot") else "other")
                shot_rows.append({
                    "shot_type": stype,
                    "dist_m": dist_m,
                    "dist_bucket": ebr.shot_dist_bucket(dist_m),
                    "fk_dist_bucket": ebr.fk_dist_bucket(dist_m),
                    "angle_deg": ang_deg,
                    "angle_bucket": ebr.shot_angle_bucket(ang_deg),
                    "body_cat": body_cat,
                    "success": 1 if outcome == "Goal" else 0,
                })

    pass_df = pd.DataFrame(pass_rows)
    shot_df = pd.DataFrame(shot_rows)
    open_shots = shot_df[~shot_df["shot_type"].isin(["Penalty", "Free Kick"])]
    penalties = shot_df[shot_df["shot_type"] == "Penalty"]
    free_kicks = shot_df[shot_df["shot_type"] == "Free Kick"]
    head_foot = open_shots[open_shots["body_cat"].isin(["head", "foot"])]

    result = {
        "label": label,
        "matches": len(match_ids),
        "passes": {
            "overall": ebr.wilson_ci(int(pass_df["success"].sum()), len(pass_df)),
            "by_distance": ebr.group_wilson(pass_df, "dist_bucket", ["0-10m", "10-20m", "20-30m", "30-40m", "40+m"]),
            "by_technique": {
                "through_ball": ebr.wilson_ci(int(pass_df[pass_df["through_ball"]]["success"].sum()), int(pass_df["through_ball"].sum())),
                "cross": ebr.wilson_ci(int(pass_df[pass_df["cross"]]["success"].sum()), int(pass_df["cross"].sum())),
            },
            "by_third": ebr.group_wilson(pass_df, "third", ["own_third", "mid_third", "att_third"]),
            "by_pressure": {
                "under_pressure": ebr.wilson_ci(int(pass_df[pass_df["under_pressure"]]["success"].sum()), int(pass_df["under_pressure"].sum())),
                "not_under_pressure": ebr.wilson_ci(int(pass_df[~pass_df["under_pressure"]]["success"].sum()), int((~pass_df["under_pressure"]).sum())),
            },
            "long_over_35m": ebr.wilson_ci(int(pass_df[pass_df["dist_m"] > 35.0]["success"].sum()), int((pass_df["dist_m"] > 35.0).sum())),
            "long_by_band": {
                "30-35m": ebr.wilson_ci(int(pass_df[(pass_df["dist_m"] >= 30.0) & (pass_df["dist_m"] < 35.0)]["success"].sum()), int(((pass_df["dist_m"] >= 30.0) & (pass_df["dist_m"] < 35.0)).sum())),
                "35-40m": ebr.wilson_ci(int(pass_df[(pass_df["dist_m"] >= 35.0) & (pass_df["dist_m"] < 40.0)]["success"].sum()), int(((pass_df["dist_m"] >= 35.0) & (pass_df["dist_m"] < 40.0)).sum())),
                "40-50m": ebr.wilson_ci(int(pass_df[(pass_df["dist_m"] >= 40.0) & (pass_df["dist_m"] < 50.0)]["success"].sum()), int(((pass_df["dist_m"] >= 40.0) & (pass_df["dist_m"] < 50.0)).sum())),
                "50+m": ebr.wilson_ci(int(pass_df[pass_df["dist_m"] >= 50.0]["success"].sum()), int((pass_df["dist_m"] >= 50.0).sum())),
            },
        },
        "shots": {
            "non_penalty_non_fk_overall": ebr.wilson_ci(int(open_shots["success"].sum()), len(open_shots)),
            "by_distance": ebr.group_wilson(open_shots, "dist_bucket", ["0-10m", "10-18m", "18-25m", "25+m"]),
            "by_angle": ebr.group_wilson(open_shots, "angle_bucket", ["0-10deg", "10-20deg", "20+deg"]),
            "by_body_part": ebr.group_wilson(head_foot, "body_cat", ["foot", "head"]),
            "penalties": ebr.wilson_ci(int(penalties["success"].sum()), len(penalties)),
            "free_kicks_overall": ebr.wilson_ci(int(free_kicks["success"].sum()), len(free_kicks)),
            "free_kicks_by_distance": ebr.group_wilson(free_kicks, "fk_dist_bucket", ["0-20m", "20-25m", "25-30m", "30+m"]),
        },
    }
    out_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return result


def fit_on_fold(fold_rates: dict, fold_path: Path) -> None:
    params = fitter.initial_wls_fit(fold_rates)
    fitter.write_params(params, version="1.3.1")
    for it in range(1, 4):
        rows = fitter.run_compare(fold_path)
        if it < 3:
            params = fitter.wls_residual_update(params, rows)
            fitter.write_params(params, version="1.3.1")


def summarize_holdout(name: str, rows: list[dict]) -> dict:
    core_rows = [r for r in rows if not r["cell"].startswith("pass: avg_passers_by_band:")]
    inside_cnt = sum(1 for r in core_rows if r["inside"])
    misses = [
        {
            "cell": r["cell"],
            "dataRate": r["dataRate"],
            "ciLow": r["ciLow"],
            "ciHigh": r["ciHigh"],
            "strongRate": r["strongRate"],
            "diffPp": round((r["strongRate"] - r["dataRate"]) * 100, 2),
            "inside": r["inside"],
        }
        for r in rows
    ]
    top_misses = sorted(
        [m for m in misses if not m["inside"] and not m["cell"].startswith("pass: avg_passers_by_band:")],
        key=lambda x: abs(x["diffPp"]),
        reverse=True,
    )[:5]
    print(f"\n=== {name}: {inside_cnt}/{len(core_rows)} existing cells INSIDE 95% Wilson CI ===")
    print("Cell | Data Rate | 95% Wilson CI | Engine (Strong) | Diff (pp) | Status")
    print("---|---|---|---|---|---")
    for m in misses:
        st = "INSIDE" if m["inside"] else "OUTSIDE"
        print(
            f"{m['cell']} | {m['dataRate']*100:.2f}% | [{m['ciLow']*100:.2f}%, {m['ciHigh']*100:.2f}%] | {m['strongRate']*100:.2f}% | {m['diffPp']:+.2f} | {st}"
        )
    print("Largest misses:", json.dumps(top_misses))
    return {"name": name, "inside": inside_cnt, "total": len(rows), "top_misses": top_misses, "rows": misses}


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    fold_a_ids = load_match_ids(FOLD_A_FILES)
    fold_b_ids = load_match_ids(FOLD_B_FILES)
    fold_a_path = OUT_DIR / "fold_a_rates.json"
    fold_b_path = OUT_DIR / "fold_b_rates.json"

    print(f"Extracting Fold A ({len(fold_a_ids)} matches) and Fold B ({len(fold_b_ids)} matches)...")
    fold_a = extract_fold(fold_a_ids, "Fold A (WC 2018 + WC 2022 + Euro 2020)", fold_a_path)
    fold_b = extract_fold(fold_b_ids, "Fold B (Euro 2024 + 1. Bundesliga 2023/24)", fold_b_path)

    original_config = CONFIG_PATH.read_text(encoding="utf-8")
    try:
        fit_on_fold(fold_a, fold_a_path)
        res_a_to_b = fitter.run_compare(fold_b_path)
        sum_ab = summarize_holdout("Train Fold A -> Test Fold B", res_a_to_b)

        fit_on_fold(fold_b, fold_b_path)
        res_b_to_a = fitter.run_compare(fold_a_path)
        sum_ba = summarize_holdout("Train Fold B -> Test Fold A", res_b_to_a)

        (OUT_DIR / "holdout_summary.json").write_text(
            json.dumps({"fold_a_to_b": sum_ab, "fold_b_to_a": sum_ba}, indent=2) + "\n",
            encoding="utf-8",
        )
    finally:
        CONFIG_PATH.write_text(original_config, encoding="utf-8")
        print("\nRestored shipped full-data config.ts.")


if __name__ == "__main__":
    main()
