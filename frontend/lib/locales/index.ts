/**
 * MeshMat Locales Hub
 */

import { en, TranslationKey } from "./en";
import { de } from "./de";
import { hi } from "./hi";
import { es } from "./es";
import { fr } from "./fr";

export { en, de, hi, es, fr };
export type { TranslationKey };

export const LOCALES: Record<string, Record<string, string>> = {
  English: en,
  German: de,
  Hindi: hi,
  Spanish: es,
  French: fr,
};

/**
 * Returns a complete dictionary for the given language.
 * Any missing key strictly falls back to the English source string.
 */
export function getLocaleDictionary(languageName?: string | null): Record<TranslationKey, string> {
  const base: Record<string, string> = { ...en };
  if (!languageName) return base as Record<TranslationKey, string>;

  const langLower = languageName.toLowerCase().trim();
  let selectedLocale: Record<string, string> | undefined;

  if (langLower.includes("german") || langLower.includes("deutsch") || langLower === "de") {
    selectedLocale = de;
  } else if (langLower.includes("hindi") || langLower.includes("हिन्दी") || langLower === "hi") {
    selectedLocale = hi;
  } else if (langLower.includes("spanish") || langLower.includes("español") || langLower.includes("es") || langLower.includes("espanol")) {
    selectedLocale = es;
  } else if (langLower.includes("french") || langLower.includes("français") || langLower.includes("fr") || langLower.includes("francais")) {
    selectedLocale = fr;
  } else {
    for (const [key, dict] of Object.entries(LOCALES)) {
      if (key.toLowerCase() === langLower) {
        selectedLocale = dict;
        break;
      }
    }
  }

  if (selectedLocale) {
    for (const [k, v] of Object.entries(selectedLocale)) {
      if (v) {
        base[k] = v;
      }
    }
  }

  return base as Record<TranslationKey, string>;
}
