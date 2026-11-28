import { describe, expect, it } from "vitest";
import { findLanguage, LANGUAGES } from "./languages";
import { en, getLocaleStatus, loadLocaleDictionary, LOCALE_REGISTRY } from "./locales";
import { bn } from "./locales/bn";
import { gu } from "./locales/gu";
import { kn } from "./locales/kn";
import { ml } from "./locales/ml";
import { mr } from "./locales/mr";
import { pa } from "./locales/pa";
import { ta } from "./locales/ta";
import { te } from "./locales/te";
import { th } from "./locales/th";
import { ur } from "./locales/ur";

const BATCH_LOCALES: Array<{ code: string; dict: Record<string, string>; rtl?: boolean }> = [
  { code: "bn", dict: bn },
  { code: "ta", dict: ta },
  { code: "te", dict: te },
  { code: "mr", dict: mr },
  { code: "gu", dict: gu },
  { code: "kn", dict: kn },
  { code: "ml", dict: ml },
  { code: "pa", dict: pa },
  { code: "ur", dict: ur, rtl: true },
  { code: "th", dict: th },
];

const PARAM_RE = /\{[a-zA-Z0-9_]+\}/g;

describe("Locale batch 1 (machine-translated)", () => {
  const enKeys = Object.keys(en).sort();

  it("has all 10 batch locales with exact en.ts key set, param tokens, non-empty strings, and machine status", async () => {
    for (const { code, dict, rtl } of BATCH_LOCALES) {
      const keys = Object.keys(dict).sort();
      expect(keys, `${code} key set`).toEqual(enKeys);

      for (const k of enKeys) {
        const val = dict[k];
        expect(typeof val, `${code}.${k} type`).toBe("string");
        expect(val.trim().length, `${code}.${k} non-empty`).toBeGreaterThan(0);

        const enParams = (en[k as keyof typeof en].match(PARAM_RE) ?? []).sort();
        const trParams = (val.match(PARAM_RE) ?? []).sort();
        expect(trParams, `${code}.${k} params`).toEqual(enParams);
      }

      // Proper nouns & hero comma split preserved
      expect(dict["credits.statement"]).toContain("StatsBomb");
      expect(dict["settings.about"]).toContain("MeshMat");
      expect(dict["home.heroTitle"]).toContain(",");

      // Registry status must be "machine" and none marked "reviewed"
      expect(LOCALE_REGISTRY[code]?.status).toBe("machine");
      expect(getLocaleStatus(code)).toBe("machine");

      // RTL check in language registry (exact id lookup + full name lookup)
      const langOpt = LANGUAGES.find((l) => l.id === code);
      expect(langOpt, `${code} in LANGUAGES`).toBeDefined();
      expect(Boolean(langOpt?.rtl)).toBe(Boolean(rtl));
      expect(findLanguage(langOpt!.name)?.id).toBe(code);

      // Dynamic loader resolves full dictionary
      const loaded = await loadLocaleDictionary(code);
      expect(loaded["home.heroTitle"]).toBe(dict["home.heroTitle"]);
    }

    // No locale in registry is marked reviewed
    for (const entry of Object.values(LOCALE_REGISTRY)) {
      expect(entry.status).toBe("machine");
    }
  });
});
