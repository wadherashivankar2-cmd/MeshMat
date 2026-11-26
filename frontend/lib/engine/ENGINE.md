# MeshMat Tactical Rating & Simulation Engine

**Config Version:** `1.1.0`  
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
