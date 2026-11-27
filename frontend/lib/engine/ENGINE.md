# MeshMat Tactical Rating & Simulation Engine

**Config Version:** `1.3.1`  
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

### Method: Data-Anchored Baselines + Bounded Offsets (`1.3.1`)
- **Pass Distance Baselines:** Replaced the single logistic distance penalty with per-delivery logit tables (`pass`, `throughBall`, `longBall`, `cross`) interpolated piecewise-linearly in logit space across `passAnchorsM = [0, 5, 10, 15, 20, 30, 40, 50, 60]`.
- **Shot & Set-Piece Baselines:** Separate logit tables for shot distance (`shotDistanceAnchorsM = [0, 6, 10, 14, 18, 25, 35]`), shot angle (`shotAngleAnchorsDeg = [0, 5, 10, 15, 20, 35, 60]`), header offset (`headerLogitOffset = 0.1566`), direct free-kick distance (`freeKickDistanceAnchorsM = [18, 22, 27, 35]`), and penalties (`penaltyBaseLogit = 1.1930`).
- **Bounded Offsets:** Ratings (`rating = 68` baseline), pressure, lane defenders, tempo, and manager style act as bounded logit offsets.
- **Per-Event Clamps:** `pass: [0.02, 0.98]`, `shot: [0.003, 0.95]`, `freeKick: [0.005, 0.50]`. Risk tier thresholds remain unchanged (`0.78 / 0.58 / 0.35`).
- **Lane Context Distribution:** `underPressureRate = 0.1544`, `laneDefenderRateByDelivery = { pass: 0.14, throughBall: 0.35, longBall: 0.35, cross: 0.40 }`.

### Comparison Table (20,000 Seeded Monte Carlo Trials per Cell, `1.3.1`)

| Cell | n | Data Rate | 95% Wilson CI | Engine (Avg) | Engine (Strong) | Strong vs CI |
|---|---:|---:|---|---:|---:|---|
| `pass: 0-10m` | 72,695 | 82.69% | [82.42%, 82.97%] | 84.41% | 83.28% | OUTSIDE |
| `pass: 10-20m` | 114,299 | 91.03% | [90.86%, 91.19%] | 91.67% | 91.01% | **INSIDE** |
| `pass: 20-30m` | 47,549 | 83.71% | [83.38%, 84.04%] | 84.88% | 83.97% | **INSIDE** |
| `pass: 30-40m` | 17,078 | 67.91% | [67.20%, 68.60%] | 69.11% | 67.31% | **INSIDE** |
| `pass: 40+m` | 16,492 | 44.34% | [43.58%, 45.10%] | 46.26% | 44.41% | **INSIDE** |
| `pass: through_ball` | 1,019 | 35.62% | [32.74%, 38.61%] | 54.41% | 35.64% | **INSIDE** |
| `pass: cross` | 6,088 | 31.23% | [30.07%, 32.40%] | 36.10% | 31.94% | **INSIDE** |
| `pass: own_third` | 70,124 | 81.12% | [80.83%, 81.41%] | 81.76% | 80.89% | **INSIDE** |
| `pass: mid_third` | 136,022 | 88.21% | [88.04%, 88.38%] | 88.94% | 88.17% | **INSIDE** |
| `pass: att_third` | 61,967 | 74.22% | [73.87%, 74.56%] | 77.89% | 74.28% | **INSIDE** |
| `pass: under_pressure` | 41,388 | 75.07% | [74.65%, 75.48%] | 76.98% | 73.75% | OUTSIDE |
| `pass: not_under_pressure` | 226,725 | 84.60% | [84.45%, 84.74%] | 86.02% | 85.61% | OUTSIDE |
| `pass: seeded_XI_long>35m` | 22,921 | 49.51% | [48.86%, 50.16%] | 68.83% | 66.35% | OUTSIDE |
| `shot: 0-10m` | 1,535 | 19.67% | [17.76%, 21.74%] | 37.07% | 21.00% | **INSIDE** |
| `shot: 10-18m` | 2,353 | 9.52% | [8.40%, 10.77%] | 20.01% | 10.17% | **INSIDE** |
| `shot: 18-25m` | 1,706 | 3.63% | [2.85%, 4.63%] | 7.38% | 3.52% | **INSIDE** |
| `shot: 25+m` | 682 | 1.47% | [0.80%, 2.68%] | 2.73% | 1.28% | **INSIDE** |
| `shot: angle_0-10deg` | 97 | 6.19% | [2.87%, 12.84%] | 11.28% | 5.56% | **INSIDE** |
| `shot: angle_10-20deg` | 2,615 | 3.37% | [2.74%, 4.13%] | 7.93% | 3.72% | **INSIDE** |
| `shot: angle_20+deg` | 3,564 | 14.14% | [13.04%, 15.32%] | 26.08% | 13.54% | **INSIDE** |
| `shot: penalty` | 89 | 73.03% | [63.00%, 81.16%] | 85.89% | 73.02% | **INSIDE** |
| `shot: fk_20-25m` | 106 | 6.60% | [3.24%, 13.01%] | 13.55% | 6.65% | **INSIDE** |
| `shot: fk_25-30m` | 90 | 2.22% | [0.61%, 7.74%] | 4.11% | 1.92% | **INSIDE** |
| `shot: fk_scenario_direct` | 238 | 4.62% | [2.60%, 8.09%] | 10.26% | 4.77% | **INSIDE** |

### Fit Log (`tools/calibration/fit.py`, `1.2.0` -> `1.3.1`)

| Parameter | Fitted Value / Change | Purpose |
|---|---|---|
| `passBaselineLogits.pass` | `[1.0642, 1.0642, 1.5208, 2.2787, 1.4958, 1.1339, 0.6279, -0.0775, -0.0775]` | WLS fit to `0-10m..20-30m` pass rates |
| `passBaselineLogits.throughBall` | `[-0.7278, ..., -0.7278]` | WLS fit to `through_ball` (`35.64%`) |
| `passBaselineLogits.longBall` | `[2.2932, ..., 2.2945, -0.4537, -0.1102, -0.1102]` | WLS fit to `30-40m` (`67.31%`), `40+m` (`44.41%`), and `D2c.1` `>35m` |
| `passBaselineLogits.cross` | `[-0.2721, ..., -0.2721]` | WLS fit to `cross` (`31.94%`) |
| `shotDistanceLogits` | `[-1.2380, -1.2380, -1.6461, -2.0543, -2.3293, -2.6044, -2.6414]` | WLS fit to `0-10m..25+m` shots |
| `shotAngleOffsetLogits` | `[1.1528, 1.1528, -1.1668, -1.1668, 0.0000, 0.3823, 0.4717]` | WLS fit to `0-10deg`, `10-20deg`, `20+deg` |
| `freeKickDistanceLogits` | `[3.0554, 2.7554, 1.1216, 0.3216]` | WLS fit to `20-25m` (`6.65%`), `25-30m` (`1.92%`), and `fk_scenario` (`4.77%`) |
| `headerLogitOffset` | `0.1566` | Empirical header vs foot logit delta (`10.65%` vs `9.25%`) |
| `penaltyBaseLogit` | `1.1930` | WLS fit to penalty conversion (`73.02%`) |
| `pressureMaxPenalty` | `0.0605` | WLS fit to pressure gap (`-11.86 pp` Strong vs `-9.53 pp` data) |
| `skillMaxImpact`, `recvMaxImpact` | `0.14`, `0.09` (from `0.25`, `0.16`) | Keep `D2c.1` / `D2d.2` / `Safe vs High` calibrated around pro baseline |
| `defenderInLanePenalty` | `0.08` (from `0.15`) | Reduce `0`-defender vs `0.35`-defender gap |
| `low_block` / `gegenpressing` | `low_block.laneUnlockOffset=0.24, shortLinkBonus=-0.07, forwardGainBonus=0.0`; `gegenpressing.laneUnlockOffset=0.08, forwardGainBonus=0.04, carrierPressureBias=0.12` | Preserve `5-4-1 low_block` lock & all-pairs manager distinctness |

### Known Limits
- **Selected Competitions Only:** Calibration uses 264 matches from 5 modern men's competitions (WC 2018/2022, Euro 2020/2024, Bundesliga 2023/24); youth/amateur/women's base rates may differ.
- **No Tracking Data:** Event data lacks full 22-player coordinates for passes, so `compare.ts` samples synthetic defender/presser placements from `laneContext`.
- **Attempted Passes Only:** StatsBomb event logs record attempted passes and shots, not unattempted passing options or off-ball runs.
