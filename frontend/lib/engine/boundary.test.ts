import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ENGINE_DIR = __dirname;
const FRONTEND_DIR = path.resolve(ENGINE_DIR, "../..");

function listFilesRecursive(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listFilesRecursive(full, exts));
    } else if (entry.isFile() && exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

describe("Engine Pure-Layer Architectural Boundary", () => {
  it("engine modules never import React/Next/UI or reference browser globals", () => {
    const engineFiles = fs
      .readdirSync(ENGINE_DIR, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith(".ts") && !e.name.endsWith(".test.ts"))
      .map((e) => path.join(ENGINE_DIR, e.name));

    const forbiddenImport = /\bfrom\s+["'](?:@\/app\/|@\/components\/|react(?:-dom)?(?:\/|$)|next(?:\/|$)|(?:\.\.\/)+(?:app|components)\/)/;
    const forbiddenBrowserGlobal = /\b(window|document|localStorage)\b/;

    for (const file of engineFiles) {
      const src = fs.readFileSync(file, "utf8");
      const rel = path.relative(FRONTEND_DIR, file);
      expect(forbiddenImport.test(src), `Forbidden UI/framework import in ${rel}`).toBe(false);
      // Strip single-line and block comments before checking browser globals
      const codeOnly = src
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      expect(forbiddenBrowserGlobal.test(codeOnly), `Forbidden browser global in ${rel}`).toBe(
        false
      );
    }
  });

  it("reports any UI files importing engine internals instead of @/lib/engine index (informational)", () => {
    const scanDirs = [
      path.join(FRONTEND_DIR, "app"),
      path.join(FRONTEND_DIR, "components"),
      path.join(FRONTEND_DIR, "lib"),
    ];
    const internalImportRe = /from\s+["'](@\/lib\/engine\/(?!index["'])[^"']+)["']/g;
    const internalUsers: string[] = [];

    for (const dir of scanDirs) {
      for (const file of listFilesRecursive(dir, [".ts", ".tsx"])) {
        if (file.startsWith(ENGINE_DIR) || file.endsWith(".test.ts")) continue;
        const src = fs.readFileSync(file, "utf8");
        const matches = Array.from(src.matchAll(internalImportRe), (m) => m[1]);
        if (matches.length > 0) {
          internalUsers.push(`${path.relative(FRONTEND_DIR, file).replace(/\\/g, "/")} -> ${matches.join(", ")}`);
        }
      }
    }

    console.log(`[BOUNDARY INFO] UI files importing engine internals (${internalUsers.length}):`, internalUsers);
    expect(Array.isArray(internalUsers)).toBe(true);
  });
});
