import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "./__golden__/freeze-manifest.json";

const ENGINE_DIR = __dirname;
const REPO_ROOT = path.resolve(ENGINE_DIR, "../../..");

const FREEZE_FAIL_MSG =
  "Engine changed. If intentional: bump CONFIG_VERSION, run npm run engine:refreeze, update docs, commit the manifest and golden file.";

function sha256Lf(filePath: string): string {
  const raw = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

describe("Engine Source & Calibration Freeze Manifest", () => {
  it("matches sha256 (LF-normalized) for every non-test engine file and base_rates.json", () => {
    const expectedFiles = (manifest as { files: Record<string, string> }).files;

    const currentEngineFiles = fs
      .readdirSync(ENGINE_DIR, { withFileTypes: true })
      .filter(
        (e) =>
          e.isFile() &&
          e.name.endsWith(".ts") &&
          !e.name.endsWith(".test.ts") &&
          !e.name.endsWith(".d.ts")
      )
      .map((e) => `frontend/lib/engine/${e.name}`)
      .sort();

    const expectedList = [...currentEngineFiles, "tools/calibration/output/base_rates.json"].sort();
    expect(Object.keys(expectedFiles).sort(), FREEZE_FAIL_MSG).toEqual(expectedList);

    for (const [relPath, expectedHash] of Object.entries(expectedFiles)) {
      const absPath = path.join(REPO_ROOT, relPath);
      expect(fs.existsSync(absPath), `${FREEZE_FAIL_MSG} (missing ${relPath})`).toBe(true);
      const actualHash = sha256Lf(absPath);
      expect(actualHash, `${FREEZE_FAIL_MSG} (${relPath})`).toBe(expectedHash);
    }
  });
});
