# MeshMat Tactical Rating & Simulation Engine

**Config Version:** `1.2.0`  
**Source of Truth:** `frontend/lib/engine/config.ts` (validated with Zod on import)

This engine turns player profiles, positions, tactical formations, and manager playstyles into deterministic probabilities for passes, through balls, long balls, crosses, dribbles, and shots. It uses pure TypeScript functions with no browser/DOM dependencies so it can run on the server, in unit tests, or inside a Web Worker.

---

## 1. The Rating Pipeline

Every player evaluation follows five steps:

1. **Position Baseline (`positions.ts`)**  
   Each of the 15 canonical positions (`GK`, `CB`, `LB`, `RB`, `LWB`, `RWB`, `DM`, `CM`, `AM`, `LM`, `RM`, `LW`, `RW`, `SS`, `ST`) starts with a baseline 24-attribute profile (`1–99`). Common slot aliases like `LCB`, `CDM`, or `CAM` map automatically to their canonical position.

2. **Role, Strengths & Weaknesses (`roles.ts`)**  
   - **Role** (19 roles, e.g. *Playmaker*, *Ball Winner*, *Clinical Finisher*) adds attribute boosts and a `pressureTolerance` modifier.
   - **Strengths** add `+6` to `+12`; **Weaknesses** subtract `6` to `12`.
   - **Diminishing-Returns Stacking:** Multiple boosts on the same attribute are sorted by magnitude and decayed by `0.75^i` (`diminishingDecay = 0.75`), capped at `+/-25` (`deltaCap = 25`) so roles and strengths never double-count.
   - **Overrides:** Any explicit user-entered attribute (`0–100`) overrides the derived value, clamped to `1–99`.

3. **Zone Fit Penalty (`effective.ts`)**  
   - If the player is in a zone belonging to their natural position or any `canAlsoPlay` position, the penalty is **`0`**.
   - Otherwise, the penalty grows by `3` points per grid zone of Manhattan distance, capped at **`12`** (`penaltyCap = 12`), and **only reduces attributes relevant to that zone** (e.g. a `CB` in the opponent box loses `finishing`, `dribbling`, and `firstTouch`, never `tackling`).

4. **Action Rating (`actions.ts`)**  
   Each action combines the actor's (and for passes, the receiver's) effective attributes in their current zones using weighted averages.

5. **Logistic Probability & Reasons (`probability.ts`, `rng.ts`)**  
   The rating advantage and pitch situation terms feed a logistic curve `p = 1 / (1 + exp(-k * (x - x0)))` (`k = 4.5`), clamped to `0.02–0.98`. Every evaluation returns:
   - `successProbability` and `interceptionProbability` (or `saveProbability` for shots)
   - `riskTier`: `Defensive` (>= 0.78), `Fair` (>= 0.58), `Risky` (>= 0.35), `Super Risky` (< 0.35)
   - `unlocked`: whether tactical & skill thresholds allow the lane
   - `reasons`: top 3 signed factors using i18n keys (never hardcoded English prose)
   - Randomness (when resolving an outcome) goes exclusively through the seeded `mulberry32` PRNG (`resolveEvent`).

---

## 2. Pitch & Zone Grid (`105m x 68m`)

The pitch is `105` metres long (`x`: `0` = own goal line -> `105` = opponent goal line) and `68` metres wide (`y`: `0` = left touchline -> `68` = right touchline). It is divided into a **`6 x 5` grid** (30 zones) from the owning team's perspective:

| Column (`x` in metres) | Zone Name |
|---|---|
| `col 0` (`0–17.5m`) | `own_box` |
| `col 1` (`17.5–35m`) | `own_third` |
| `col 2` (`35–52.5m`) | `mid_def` |
| `col 3` (`52.5–70m`) | `mid_att` |
| `col 4` (`70–87.5m`) | `att_third` |
| `col 5` (`87.5–105m`) | `opp_box` |

| Row (`y` in metres) | Lane Name |
|---|---|
| `row 0` (`0–13.6m`) | `left_wing` |
| `row 1` (`13.6–27.2m`) | `left_half` |
| `row 2` (`27.2–40.8m`) | `center` |
| `row 3` (`40.8–54.4m`) | `right_half` |
| `row 4` (`54.4–68m`) | `right_wing` |

---

## 3. Action Rating Formulas

| Action | Formula Weights |
|---|---|
| `pass` | `45% passing + 20% firstTouch + 20% vision + 15% composure` |
| `throughBall` | `40% vision + 25% passing + 20% receiver.pace + 15% composure` |
| `longBall` | `45% longPassing + 25% vision + 15% passing + 15% composure` |
| `cross` | `45% crossing + 20% vision + 20% passing + 15% pace` |
| `dribble` | `40% dribbling + 25% agility + 20% acceleration + 15% composure` |
| `shot` | `45% finishing + 25% composure + 15% positioning + 15% longShots` |
| `tackle` | `45% tackling + 25% marking + 15% strength + 15% positioning` |
| `interception` | `45% interceptions + 25% positioning + 15% vision + 15% acceleration` |
| `press` | `40% pressing + 25% workRate + 20% stamina + 15% acceleration` |
| `save` | `45% reflexes + 25% handling + 20% positioning + 10% agility` |

---

## 4. Team Context & Unlock Rules

- **Formations (`formation.ts`):** `4-3-3`, `4-4-2`, `4-2-3-1`, `3-5-2`, `5-4-1`, `4-1-2-3` define `width`, `compactness`, `midfieldCount`, `lineHeight`, `linkUpBonus`, and `laneUnlockThresholdOffset`.
- **Playstyles & Managers (`playstyle.ts`):**
  - *Pep Guardiola* -> `tiki_taka`
  - *Brian Clough* -> `counter_attack`
  - *José Mourinho* -> `low_block`
  - *Ralf Rangnick* -> `gegenpressing`
- **Lane Unlock Rules:**
  - Every lane requires `successProbability >= 0.38 + formation.laneUnlockThresholdOffset + playstyle.laneUnlockOffset` and `offside === false`.
  - **Through Ball:** additionally requires passer `vision >= 62` and receiver `pace >= 64`.
  - **Long Ball:** additionally requires passer `longPassing >= 60`.
  - **Shot:** unlocked for penalties or shots within `35m` of goal.

---

## 5. How to Tune

1. All tunable numbers live in `frontend/lib/engine/config.ts`. Never hardcode magic numbers in other files.
2. To adjust completion rates, edit `probability.*BaseX0` (lower `x0` increases success probability; higher `x0` decreases it) or situation penalties (`distancePenaltyPerM`, `defenderInLanePenalty`, `pressureMaxPenalty`, `shotDistancePenaltyPerM`).
3. Run `npx vitest run` in `frontend/` to verify all property tests and the 20,000-trial Monte Carlo calibration (`calibration.test.ts`).
4. Bump `CONFIG_VERSION` whenever calibrated constants change.

---

## 6. Empirical Calibration (StatsBomb Open Data)

### Data Source & Attribution
- **Source:** StatsBomb Open Data (`https://github.com/statsbomb/open-data`), 264 matches (268,113 passes, 6,603 shots) across FIFA World Cup 2022, FIFA World Cup 2018, UEFA Euro 2024, UEFA Euro 2020, and 1. Bundesliga 2023/2024. Coordinates converted from `120 x 80` to `105 x 68 m`.
- **Attribution:** Data provided by StatsBomb Open Data (`https://github.com/statsbomb/open-data`). Per StatsBomb Terms & Conditions, published analyses must credit StatsBomb as the data source and display the StatsBomb logo.
- **Opponent Mapping:** Professional match data maps to the **`Strong` (`74`)** opponent preset (`Average = 62` is below baseline outfield ratings `65–72` and represents amateur/semi-pro opposition, whereas `Strong = 74` represents organized professional defenders and goalkeepers).
- **In-App Credit (Later Step):** Adding the StatsBomb credit and logo to the in-app UI footer/about modal is deferred to a later UI step.

### Comparison Table (20,000 Seeded Monte Carlo Trials per Cell)

| Cell | n | Data Rate | 95% Wilson CI | Engine (Avg) | Engine (Strong) | Strong vs CI |
|---|---:|---:|---|---:|---:|---|
| `pass: 0-10m` | 72,695 | 82.69% | [82.42%, 82.97%] | 92.06% | 91.57% | OUTSIDE |
| `pass: 10-20m` | 114,299 | 91.03% | [90.86%, 91.19%] | 86.18% | 85.17% | OUTSIDE |
| `pass: 20-30m` | 47,549 | 83.71% | [83.38%, 84.04%] | 74.02% | 72.19% | OUTSIDE |
| `pass: 30-40m` | 17,078 | 67.91% | [67.20%, 68.60%] | 37.51% | 35.66% | OUTSIDE |
| `pass: 40+m` | 16,492 | 44.34% | [43.58%, 45.10%] | 27.09% | 25.28% | OUTSIDE |
| `pass: through_ball` | 1,019 | 35.62% | [32.74%, 38.61%] | 49.00% | 20.00% | OUTSIDE |
| `pass: cross` | 6,088 | 31.23% | [30.07%, 32.40%] | 35.41% | 31.63% | **INSIDE** |
| `pass: own_third` | 70,124 | 81.12% | [80.83%, 81.41%] | 74.16% | 71.88% | OUTSIDE |
| `pass: mid_third` | 136,022 | 88.21% | [88.04%, 88.38%] | 70.49% | 68.36% | OUTSIDE |
| `pass: att_third` | 61,967 | 74.22% | [73.87%, 74.56%] | 64.06% | 60.82% | OUTSIDE |
| `pass: under_pressure` | 41,388 | 75.07% | [74.65%, 75.48%] | 64.50% | 60.71% | OUTSIDE |
| `pass: not_under_pressure` | 226,725 | 84.60% | [84.45%, 84.74%] | 74.72% | 72.64% | OUTSIDE |
| `pass: seeded_XI_long>35m` | 22,921 | 49.51% | [48.86%, 50.16%] | 68.54% | 65.92% | OUTSIDE |
| `shot: 0-10m` | 1,535 | 19.67% | [17.76%, 21.74%] | 39.34% | 22.86% | OUTSIDE |
| `shot: 10-18m` | 2,353 | 9.52% | [8.40%, 10.77%] | 16.52% | 7.99% | OUTSIDE |
| `shot: 18-25m` | 1,706 | 3.63% | [2.85%, 4.63%] | 7.03% | 3.25% | **INSIDE** |
| `shot: 25+m` | 682 | 1.47% | [0.80%, 2.68%] | 3.62% | 2.05% | **INSIDE** |
| `shot: angle_0-10deg` | 97 | 6.19% | [2.87%, 12.84%] | 4.78% | 2.48% | OUTSIDE |
| `shot: angle_10-20deg` | 2,615 | 3.37% | [2.74%, 4.13%] | 7.60% | 3.64% | **INSIDE** |
| `shot: angle_20+deg` | 3,564 | 14.14% | [13.04%, 15.32%] | 22.95% | 11.87% | OUTSIDE |
| `shot: penalty` | 89 | 73.03% | [63.00%, 81.16%] | 86.13% | 73.42% | **INSIDE** |
| `shot: fk_20-25m` | 106 | 6.60% | [3.24%, 13.01%] | 3.52% | 2.04% | OUTSIDE |
| `shot: fk_25-30m` | 90 | 2.22% | [0.61%, 7.74%] | 2.45% | 2.02% | **INSIDE** |
| `shot: fk_scenario_direct` | 238 | 4.62% | [2.60%, 8.09%] | 2.00% | 2.00% | OUTSIDE |

### Tuning Log (`config.ts` `1.1.0` -> `1.2.0`)

| Constant | Old | New | Reason |
|---|---:|---:|---|
| `shortPassBaseX0` | `-0.56` | `-0.45` | Reduce `0-10m` pass over-optimism while keeping `D2c.1` short avg in `80–95%`. |
| `mediumPassBaseX0` | `-0.30` | `-0.35` | Lift `10-20m` and `20-30m` pass rates toward empirical data without breaking `D2c.1`. |
| `longBallBaseX0` | `-0.24` | `-0.22` | Maintain `D2c.1` `long>35mAvg <= 70%` (`68.5%`) and `>= 3` displayed risk tiers. |
| `throughBallBaseX0` | `0.12` | `0.02` | Lift through-ball rate toward `35.6%` while keeping `D2c.1` `throughAvg <= 75%` and Pep vs Mourinho lane diff `>= 2`. |
| `crossBaseX0` | `0.15` | `-0.24` | Bring cross completion from `6.19%` into `[30.07%, 32.40%]` (`31.63%`). |
| `shotBaseX0` | `0.30` | `0.50` | Lower `0-10m` shot conversion from `29.86%` toward `19.67%` while keeping `calibration.test.ts` in `[6%, 13%]`. |
| `penaltyBaseX0` | `0.19` | `-0.02` | Bring `Strong` GK penalty conversion from `51.44%` into `[63.00%, 81.16%]` (`73.42%`). |
| `distancePenaltyPerM` | `0.008` | `0.0085` | Slightly steeper pass distance decay to balance `mediumPassBaseX0`. |
| `defenderInLanePenalty` | `0.18` | `0.15` | Reduce excessive lane-defender penalty on crosses, through balls, and long balls. |
| `pressureMaxPenalty` | `0.22` | `0.12` | Align pressure drop (`-11.93 pp` Strong, `-10.22 pp` Avg) with empirical `-9.53 pp`. |
| `shotDistancePenaltyPerM` | `0.028` | `0.013` | Flatten shot distance curve so `18-25m` (`3.25%`) and `25+m` (`2.05%`) match data. |
| `shotDefenderPenalty` | `0.16` | `0.12` | Prevent blocked-cone shots from collapsing to the `2%` floor. |

### Known Limits
- **Selected Competitions Only:** Calibration uses 264 matches from 5 modern men's competitions (WC 2018/2022, Euro 2020/2024, Bundesliga 2023/24); youth/amateur/women's base rates may differ.
- **No Tracking Data:** Event data lacks full 22-player coordinates for passes, so `compare.ts` samples synthetic defender/presser placements.
- **Model Scope:** Headers vs foot shots are not distinguished in `ShotContext`; direct free-kick shots share `shotBaseX0` (hitting the `2%` floor in the seeded scenario); and `D2c.1` / `D2d.2` invariants bound how far `longBallBaseX0` and `throughBallBaseX0` can move.
