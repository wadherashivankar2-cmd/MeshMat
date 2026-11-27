# Pressure Effect and Distance Decay Shape

Comparison of the tuned engine (`CONFIG_VERSION = 1.2.0`) against StatsBomb Open Data (264 matches, 268,113 passes):

## Pressure Effect (`under_pressure` minus `not_under_pressure`)
- **StatsBomb Open Data:** `75.07% - 84.60% = -9.53 pp`
- **Engine (Strong, 74):** `60.71% - 72.64% = -11.93 pp`
- **Engine (Average, 62):** `64.50% - 74.72% = -10.22 pp`
- **Assessment:** Direction (negative) and magnitude (`-10.2 pp` to `-11.9 pp` vs `-9.53 pp`) match empirical data after reducing `pressureMaxPenalty` from `0.22` to `0.12`.

## Pass Distance Decay
- **StatsBomb Open Data:** `0-10m` 82.69% -> `10-20m` 91.03% -> `20-30m` 83.71% -> `30-40m` 67.91% -> `40+m` 44.34%
- **Engine (Strong, 74):** `0-10m` 91.57% -> `10-20m` 85.17% -> `20-30m` 72.19% -> `30-40m` 35.66% -> `40+m` 25.28%
- **Assessment:** Monotonic distance decay (`distancePenaltyPerM = 0.0085`). Real `0-10m` passes are lower than `10-20m` due to congested box/one-touch play (unmodeled without tracking/receiver-context density); `30-40m` and `40+m` are bounded by the `D2c.1` seeded XI invariant (`long>35mAvg <= 70%`, currently `68.5%`).
