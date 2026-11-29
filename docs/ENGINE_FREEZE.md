# MeshMat Engine Freeze

The tactical rating and simulation engine in `frontend/lib/engine/` is **frozen** at `CONFIG_VERSION = "1.3.1"` so UI, localization, and UX work cannot accidentally shift simulation probabilities or break deterministic demo seeds.

## What Is Frozen

1. **Source & Data Checksums (`frontend/lib/engine/__golden__/freeze-manifest.json`):**
   - LF-normalized SHA-256 hashes of every non-test `.ts` module under `frontend/lib/engine/`.
   - LF-normalized SHA-256 hash of `tools/calibration/output/base_rates.json`.
   - Markdown documentation (`*.md`) is excluded from the hash manifest.
   - Enforced by `frontend/lib/engine/freeze.test.ts`.
2. **Golden Regression Outputs (`frontend/lib/engine/__golden__/golden.json`):**
   - `CONFIG_VERSION` and the 6 Monte Carlo calibration values (`calibration.test.ts` seeds 101..606).
   - Seed XI lane evaluations (`ply_01..ply_11` x 6 formations x 4 playstyles x 4 managers x 4 delivery types: `probability` to `1e-9`, `riskTier`, `unlocked`, and top-3 reason keys).
   - Shot evaluations from `ply_09` and `ply_11` across all formation/playstyle/manager combinations.
   - Deterministic `resolveEvent` outcomes for seeds `1..50` on the demo setup.
   - Enforced by `frontend/lib/engine/golden.test.ts`.
3. **Architectural Boundary (`frontend/lib/engine/boundary.test.ts`):**
   - Ensures engine modules have zero React/Next/UI imports and zero `window`, `document`, or `localStorage` references.

## How to Change the Engine Deliberately

1. Edit the required engine module or `frontend/lib/engine/config.ts` and bump `CONFIG_VERSION`.
2. Re-run calibration checks (`tools/calibration/compare.ts` and `tools/calibration/holdout.py`).
3. Regenerate the golden snapshot and manifest explicitly (tests never write files):
   ```bash
   cd frontend
   npm run engine:refreeze
   ```
4. Update `frontend/lib/engine/ENGINE.md` and `docs/ENGINE_ONE_PAGER.md`.
5. Run `npx vitest run` and `npx playwright test`, then commit the updated engine files, manifest, and golden snapshot together.

## Allowed Empirical Claims

- Fitted to 268,000 real passes and 6,600 shots from StatsBomb open data, with a held-out check.
- Set pieces (`89` penalties, `238` direct free kicks) remain too sparse for statistical calibration claims.
- Long-ball per-band calibration remains documented in `ENGINE.md` and `docs/ENGINE_ONE_PAGER.md`.
