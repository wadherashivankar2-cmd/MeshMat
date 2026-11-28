# MeshMat Tactical Engine — One-Pager for Judges

## What the Engine Does
The MeshMat engine (`frontend/lib/engine/`, Config `1.3.1`) is a pure TypeScript tactical rating and simulation engine with no browser or DOM dependencies. It converts player profiles, pitch coordinates, formations, and manager playstyles into deterministic probabilities for passes, through balls, long balls, crosses, dribbles, and shots, and resolves outcomes using a seeded `mulberry32` PRNG.

## Inputs
- **Player Profiles:** Canonical position (`15` positions), tactical role (`19` roles), strengths (`+6` to `+12`), weaknesses (`-6` to `-12`), `canAlsoPlay` positions, and optional explicit attribute overrides (`1–99`).
- **Pitch & Zone Context:** `105m × 68m` pitch divided into a `6 × 5` grid (`30` zones), plus defender/presser coordinates.
- **Team & Match Context:** Formation (`4-3-3`, `4-4-2`, `4-2-3-1`, `3-5-2`, `5-4-1`, `4-1-2-3`), manager playstyle (*Pep Guardiola*, *Brian Clough*, *José Mourinho*, *Ralf Rangnick*), Pass Risk, Tempo, Opponent Strength (`Average = 62`, `Strong = 74`), Scenario (`open_play`, `throw_in`, `free_kick`), and `playSeed`.

## How Outputs Are Produced
1. **Effective Attributes:** Position baseline + diminishing-returns role/trait stacking (`0.75^i` decay, `+/-25` cap) minus zone-fit penalty (`3` per grid zone out of position, capped at `12`).
2. **Action Rating & Logit Probability:** Weighted attribute combination combined with data-anchored distance/angle logit tables and bounded tactical offsets, clamped to `[0.02, 0.98]` (passes), `[0.003, 0.95]` (open-play shots), and `[0.005, 0.50]` (direct free kicks).
3. **Structured Output:** `successProbability`, `riskTier` (`Defensive >= 0.78`, `Fair >= 0.58`, `Risky >= 0.35`, `Super Risky < 0.35`), `unlocked` gate, top 3 signed `reasons` (i18n keys), and deterministic `resolveEvent` outcomes.

## Limits
Fitted to 268,000 real passes and 6,600 shots from StatsBomb open data, with a held-out check:
- **Dataset Scope:** `264` matches (`268,113` passes, `6,603` shots: `6,276` open-play/non-FK shots, `89` penalties, `238` direct free kicks) across 5 modern men's competitions (WC 2018, WC 2022, Euro 2020, Euro 2024, 1. Bundesliga 2023/24). Amateur, youth, and women's rates may differ.
- **In-Sample Fit (`1.3.1`, 20,000 Monte Carlo trials at `Strong = 74`):** `20/24` cells fall inside the 95% Wilson CI (`4` outside: `pass: 0-10m`, `pass: under_pressure`, `pass: not_under_pressure`, `pass: seeded_XI_long>35m`).
- **Held-Out Check (2-Fold Split):**
  - **Fold A (`179` matches) -> Fold B (`85` matches):** `15/24` cells inside Fold B 95% CI.
  - **Fold B (`85` matches) -> Fold A (`179` matches):** `8/24` cells inside Fold A 95% CI.
  - The two directions gave `15/24` and `8/24`, so held-out fit is partial and the engine should be treated as approximate.
- **Long-Ball Gap (`pass: seeded_XI_long>35m`):** The engine overpredicts long balls >35m by **`+16.83 pp`** in-sample (`66.34%` Engine Strong vs `49.51%` data, 95% CI `[48.86%, 50.16%]`), **`+17.09 pp`** in Fold A->B (`66.52%` vs `49.43%`), and **`+16.43 pp`** in Fold B->A (`65.97%` vs `49.54%`).
- **Sparse Set Pieces:** With only `89` penalties (`20` in Fold B) and `238` direct free kicks (`69` in Fold B), set pieces are too sparse to call calibrated.
- **No Tracking Data & Attempted Events Only:** Event data logs attempted passes/shots only and lacks full 22-player tracking coordinates.

## Design Assumptions (Not Fitted to Data)
Each term below is bounded (about 3 percentage points or less) and is not calibrated against StatsBomb:
- **Pressure resistance:** Derived from receiver `composure`, `firstTouch`, and `strength` under nearby marking pressure.
- **Dynamic home zones:** Phase- and ball-shifted home-zone anchors with bounded `+/-6` attribute adjustments.
- **`offBallMovement` and `aerial`/`workRate` terms:** Unmarked receiver movement, aerial duel, and work-rate adjustments.
- **Shot context:** Bounded shot-probability offsets from team formation and manager playstyle.
- **Team-driven lane options:** Formation and playstyle adjustments to visible lane counts and unlock thresholds.

## Known Limits
- **Long-ball overprediction gap:** `pass: seeded_XI_long>35m` overpredicts by `+16.83 pp` in-sample (`+17.09 pp` Fold A->B, `+16.43 pp` Fold B->A).
- **Formation lane counts:** Only `3-5-2` and `5-4-1` change visible lane counts with setup.
- **Attacking direction:** `/simulate` attacks left to right only.
- **Set pieces too sparse:** Penalties (`89`) and direct free kicks (`238`) have too few samples to calibrate.
- **Seed XI rights:** Seed XI uses real player/manager names and photos (hackathon demo only; replace before any public or commercial release).

## Data Credit
Data provided by StatsBomb Open Data (`https://github.com/statsbomb/open-data`).
