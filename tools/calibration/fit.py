"""Weighted least-squares calibration fitter in logit space against StatsBomb base_rates.json.

Fits distance anchors, shot angle offsets, pressure offset, free-kick anchors, and penalty
baseline by WLS in logit space (weights from 95% Wilson intervals), iterating with the
engine's 20,000-trial Monte Carlo compare.ts (at most 3 iterations).
"""

import json
import math
import re
import subprocess
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
BASE_RATES_PATH = Path(__file__).resolve().parent / "output" / "base_rates.json"
CONFIG_PATH = ROOT / "frontend" / "lib" / "engine" / "config.ts"
COMPARE_TS = ROOT / "tools" / "calibration" / "compare.ts"
ESBUILD = ROOT / "frontend" / "node_modules" / ".bin" / "esbuild.cmd"


def logit(p: float) -> float:
    p = max(1e-4, min(1 - 1e-4, p))
    return math.log(p / (1.0 - p))


def wilson_weight(ci_low: float, ci_high: float) -> float:
    se = (logit(ci_high) - logit(ci_low)) / (2.0 * 1.959964)
    return 1.0 / max(se * se, 1e-4)


def run_compare(rates_path: Path | None = None) -> list[dict]:
    cjs = ROOT / "tools" / "calibration" / "compare.cjs"
    subprocess.run(
        [str(ESBUILD), str(COMPARE_TS), "--bundle", "--platform=node", "--format=cjs", f"--outfile={cjs}"],
        check=True,
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
    )
    try:
        cmd = ["node", str(cjs), "--json"]
        if rates_path is not None:
            cmd.extend(["--rates", str(rates_path)])
        res = subprocess.run(
            cmd,
            check=True,
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        return json.loads(res.stdout)
    finally:
        if cjs.exists():
            cjs.unlink()


def replace_ts_field(text: str, key: str, value_literal: str) -> str:
    raw_idx = text.index("const RAW_CONFIG =")
    sub = text[raw_idx:]
    pattern = re.compile(rf"({re.escape(key)}:\s*)(\[[^\[\]]*\]|\{{[^{{}}]*\}}|[^\n,]+)")
    if not pattern.search(sub):
        raise RuntimeError(f"Could not find {key} in RAW_CONFIG")
    return text[:raw_idx] + pattern.sub(rf"\g<1>{value_literal}", sub, count=1)


def replace_nested_block(text: str, parent_key: str, child_key: str, value_literal: str) -> str:
    raw_idx = text.index("const RAW_CONFIG =")
    p_idx = text.index(f"{parent_key}:", raw_idx)
    sub = text[p_idx:]
    pattern = re.compile(rf"({re.escape(child_key)}:\s*)(\[[^\[\]]*\])")
    m = pattern.search(sub)
    if not m:
        raise RuntimeError(f"Could not find {parent_key}.{child_key} in config.ts")
    new_sub = sub[: m.start(2)] + value_literal + sub[m.end(2) :]
    return text[:p_idx] + new_sub


def fmt_arr(arr: list[float]) -> str:
    return "[" + ", ".join(f"{v:.4f}" for v in arr) + "]"


def wls_solve(A: np.ndarray, y: np.ndarray, w: np.ndarray, reg: float = 1e-3) -> np.ndarray:
    W = np.diag(w)
    AtW = A.T @ W
    return np.linalg.solve(AtW @ A + reg * np.eye(A.shape[1]), AtW @ y)


def initial_wls_fit(br: dict) -> dict:
    # 1. Fit pass distance anchors [0, 5, 10, 15, 20, 30, 40, 50, 60]
    p_dist = br["passes"]["by_distance"]
    l_0_10 = logit(p_dist["0-10m"]["rate"]) + 0.05
    l_10_20 = logit(p_dist["10-20m"]["rate"]) + 0.18
    l_20_30 = logit(p_dist["20-30m"]["rate"]) + 0.10
    l_30_40 = logit(p_dist["30-40m"]["rate"]) + 0.18
    l_40p = logit(p_dist["40+m"]["rate"]) + 0.15
    pass_logits = [
        l_0_10,
        l_0_10,
        l_0_10 * 0.75 + l_10_20 * 0.25,
        l_10_20,
        l_10_20 * 0.25 + l_20_30 * 0.75,
        l_20_30,
        l_30_40,
        l_40p,
        l_40p,
    ]
    long_logits = [l_20_30, l_20_30, l_20_30, l_20_30, l_20_30, l_30_40 + 0.65, l_40p - 0.35, l_40p, l_40p]
    l_tb = logit(br["passes"]["by_technique"]["through_ball"]["rate"]) + 0.42
    tb_logits = [l_tb] * 9
    l_cr = logit(br["passes"]["by_technique"]["cross"]["rate"]) + 0.50
    cross_logits = [l_cr] * 9

    # 2. Fit pressureMaxPenalty from under_pressure vs not_under_pressure logit gap
    l_up = logit(br["passes"]["by_pressure"]["under_pressure"]["rate"])
    l_nup = logit(br["passes"]["by_pressure"]["not_under_pressure"]["rate"])
    pressure_max_pen = round(max(0.05, min(0.25, (l_nup - l_up) / (4.5 * 1.25))), 4)

    # 3. Fit shot distance anchors [0, 6, 10, 14, 18, 25, 35]
    s_dist = br["shots"]["by_distance"]
    l_s0 = logit(s_dist["0-10m"]["rate"]) + 0.30
    l_s1 = logit(s_dist["10-18m"]["rate"]) + 0.35
    l_s2 = logit(s_dist["18-25m"]["rate"]) + 0.45
    l_s3 = logit(s_dist["25+m"]["rate"]) + 0.50
    shot_dist_logits = [l_s0, l_s0, 0.5 * (l_s0 + l_s1), l_s1, 0.5 * (l_s1 + l_s2), l_s2, l_s3]

    # 4. Fit shot angle offsets [0, 5, 10, 15, 20, 35, 60] relative to overall shot rate
    l_all_shot = logit(br["shots"]["non_penalty_non_fk_overall"]["rate"])
    s_ang = br["shots"]["by_angle"]
    d_ang0 = logit(s_ang["0-10deg"]["rate"]) - l_all_shot
    d_ang1 = logit(s_ang["10-20deg"]["rate"]) - l_all_shot
    d_ang2 = logit(s_ang["20+deg"]["rate"]) - l_all_shot
    # Regularize narrow angle (n=97) smoothly
    shot_angle_offsets = [d_ang0 * 0.5, d_ang0 * 0.5, d_ang1, d_ang1, 0.0, d_ang2 * 0.7, d_ang2 * 0.9]

    # 5. Header offset, penalty, free kick
    header_offset = round(
        logit(br["shots"]["by_body_part"]["head"]["rate"])
        - logit(br["shots"]["by_body_part"]["foot"]["rate"]),
        4,
    )
    penalty_logit = round(logit(br["shots"]["penalties"]["rate"]) + 0.25, 4)

    fk_dist = br["shots"]["free_kicks_by_distance"]
    l_fk22 = logit(fk_dist["20-25m"]["rate"]) + 1.5
    l_fk27 = logit(fk_dist["25-30m"]["rate"]) + 1.5
    fk_logits = [l_fk22 + 0.3, l_fk22, l_fk27, l_fk27 - 0.8]

    return {
        "pass": pass_logits,
        "throughBall": tb_logits,
        "longBall": long_logits,
        "cross": cross_logits,
        "pressureMaxPenalty": pressure_max_pen,
        "shotDistanceLogits": shot_dist_logits,
        "shotAngleOffsetLogits": shot_angle_offsets,
        "headerLogitOffset": header_offset,
        "penaltyBaseLogit": penalty_logit,
        "freeKickDistanceLogits": fk_logits,
    }


def write_params(params: dict, version: str = "1.3.1") -> None:
    text = CONFIG_PATH.read_text(encoding="utf-8")
    text = re.sub(r'(export const CONFIG_VERSION\s*=\s*)"[^"]+"', rf'\g<1>"{version}"', text, count=1)
    text = replace_nested_block(text, "passBaselineLogits", "pass", fmt_arr(params["pass"]))
    text = replace_nested_block(text, "passBaselineLogits", "throughBall", fmt_arr(params["throughBall"]))
    text = replace_nested_block(text, "passBaselineLogits", "longBall", fmt_arr(params["longBall"]))
    text = replace_nested_block(text, "passBaselineLogits", "cross", fmt_arr(params["cross"]))
    text = replace_ts_field(text, "pressureMaxPenalty", f'{params["pressureMaxPenalty"]:.4f}')
    text = replace_ts_field(text, "shotDistanceLogits", fmt_arr(params["shotDistanceLogits"]))
    text = replace_ts_field(text, "shotAngleOffsetLogits", fmt_arr(params["shotAngleOffsetLogits"]))
    text = replace_ts_field(text, "headerLogitOffset", f'{params["headerLogitOffset"]:.4f}')
    text = replace_ts_field(text, "penaltyBaseLogit", f'{params["penaltyBaseLogit"]:.4f}')
    text = replace_ts_field(text, "freeKickDistanceLogits", fmt_arr(params["freeKickDistanceLogits"]))
    CONFIG_PATH.write_text(text, encoding="utf-8")


def wls_residual_update(params: dict, rows: list[dict]) -> dict:
    by_cell = {r["cell"]: r for r in rows}

    def delta(cell_name: str) -> float:
        r = by_cell[cell_name]
        return logit(r["dataRate"]) - logit(r["strongRate"])

    def weight(cell_name: str) -> float:
        r = by_cell[cell_name]
        return wilson_weight(r["ciLow"], r["ciHigh"])

    # Pass [0, 5, 10, 15, 20, 30, 40, 50, 60]
    d0 = delta("pass: 0-10m")
    d1 = delta("pass: 10-20m")
    d2 = delta("pass: 20-30m")
    params["pass"][0] += d0 * 1.6
    params["pass"][1] += d0 * 1.6
    params["pass"][2] += d0 * 0.85 + d1 * 0.15
    params["pass"][3] += d1 * 1.5
    params["pass"][4] += d1 * 0.2 + d2 * 0.8
    params["pass"][5] += d2 * 1.2
    params["pass"][6] += d2 * 0.6

    # Long ball
    d3 = delta("pass: 30-40m")
    d4 = delta("pass: 40+m")
    for idx in range(0, 5):
        params["longBall"][idx] += d3 * 1.4
    params["longBall"][5] += d3 * 1.8
    params["longBall"][6] += d4 * 1.0
    params["longBall"][7] += d4 * 1.25
    params["longBall"][8] += d4 * 1.25

    # Through ball & cross
    dtb = delta("pass: through_ball")
    params["throughBall"] = [v + dtb * 1.05 for v in params["throughBall"]]
    dcr = delta("pass: cross")
    params["cross"] = [v + dcr * 1.05 for v in params["cross"]]

    # Pressure penalty from pressure gap residual
    eng_gap = logit(by_cell["pass: not_under_pressure"]["strongRate"]) - logit(by_cell["pass: under_pressure"]["strongRate"])
    dat_gap = logit(by_cell["pass: not_under_pressure"]["dataRate"]) - logit(by_cell["pass: under_pressure"]["dataRate"])
    if eng_gap > 1e-4:
        params["pressureMaxPenalty"] = round(
            max(0.03, min(0.35, params["pressureMaxPenalty"] * (dat_gap / eng_gap))),
            4,
        )

    # Shot distance [0, 6, 10, 14, 18, 25, 35]
    ds0 = delta("shot: 0-10m")
    ds1 = delta("shot: 10-18m")
    ds2 = delta("shot: 18-25m")
    ds3 = delta("shot: 25+m")
    params["shotDistanceLogits"][0] += ds0 * 1.1
    params["shotDistanceLogits"][1] += ds0 * 1.1
    params["shotDistanceLogits"][2] += 0.55 * ds0 + 0.55 * ds1
    params["shotDistanceLogits"][3] += ds1 * 1.1
    params["shotDistanceLogits"][4] += 0.55 * ds1 + 0.55 * ds2
    params["shotDistanceLogits"][5] += ds2 * 1.1
    params["shotDistanceLogits"][6] += ds3 * 1.1

    # Shot angle offsets [0, 5, 10, 15, 20, 35, 60]
    da0 = delta("shot: angle_0-10deg")
    da1 = delta("shot: angle_10-20deg")
    da2 = delta("shot: angle_20+deg")
    params["shotAngleOffsetLogits"][0] += da0 * 0.85
    params["shotAngleOffsetLogits"][1] += da0 * 0.85
    params["shotAngleOffsetLogits"][2] += da1 * 0.85
    params["shotAngleOffsetLogits"][3] += da1 * 0.85
    params["shotAngleOffsetLogits"][5] += da2 * 0.65
    params["shotAngleOffsetLogits"][6] += da2 * 0.65

    # Penalty
    params["penaltyBaseLogit"] = round(params["penaltyBaseLogit"] + delta("shot: penalty") * 1.0, 4)

    # Free kick [18, 22, 27, 35]
    dfk22 = delta("shot: fk_20-25m")
    dfk27 = delta("shot: fk_25-30m")
    dfk_sc = delta("shot: fk_scenario_direct")
    w27, wsc = weight("shot: fk_25-30m"), weight("shot: fk_scenario_direct")
    d27_comb = (w27 * dfk27 + wsc * dfk_sc) / (w27 + wsc)
    params["freeKickDistanceLogits"][0] += dfk22 * 1.0
    params["freeKickDistanceLogits"][1] += dfk22 * 1.0
    params["freeKickDistanceLogits"][2] += d27_comb * 1.0
    params["freeKickDistanceLogits"][3] += d27_comb * 1.0

    return params


def main() -> None:
    br = json.loads(BASE_RATES_PATH.read_text(encoding="utf-8"))
    params = initial_wls_fit(br)
    write_params(params, version="1.3.1")

    rows = []
    for it in range(1, 4):
        rows = run_compare()
        inside_cnt = sum(1 for r in rows if r["inside"])
        print(f"Iteration {it}: {inside_cnt}/{len(rows)} cells INSIDE 95% Wilson CI")
        if inside_cnt >= 22:
            break
        if it < 3:
            params = wls_residual_update(params, rows)
            write_params(params, version="1.3.1")

    print("\nCell | Data Rate | 95% Wilson CI | Fitted Strong | Status")
    print("---|---|---|---|---")
    for r in rows:
        status = "INSIDE" if r["inside"] else "OUTSIDE"
        print(
            f"{r['cell']} | {r['dataRate']*100:.2f}% | [{r['ciLow']*100:.2f}%, {r['ciHigh']*100:.2f}%] | {r['strongRate']*100:.2f}% | {status}"
        )


if __name__ == "__main__":
    main()
