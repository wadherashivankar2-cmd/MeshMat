/**
 * MeshMat Locales Hub
 *
 * Core packs: EN, DE, HI, ES, FR, PT, IT, NL, JA, KO, AR, TR, RU, PL, ID, ZH.
 * All 105+ global languages cleanly fallback to EN for any missing key.
 */

import { en, TranslationKey } from "./en";
import { de } from "./de";
import { hi } from "./hi";
import { es } from "./es";
import { fr } from "./fr";
import { pt } from "./pt";
import { it } from "./it";
import { nl } from "./nl";
import { ja } from "./ja";
import { ko } from "./ko";
import { ar } from "./ar";
import { tr } from "./tr";
import { ru } from "./ru";
import { pl } from "./pl";
import { id } from "./id";
import { zh } from "./zh";

export { en, de, hi, es, fr, pt, it, nl, ja, ko, ar, tr, ru, pl, id, zh };
export type { TranslationKey };

export const LOCALES: Record<string, Record<string, string>> = {
  // English
  en,
  English: en,

  // German
  de,
  German: de,
  Deutsch: de,

  // Hindi
  hi,
  Hindi: hi,
  "हिन्दी": hi,

  // Spanish
  es,
  Spanish: es,
  Español: es,
  Espanol: es,

  // French
  fr,
  French: fr,
  Français: fr,
  Francais: fr,

  // Portuguese
  pt,
  Portuguese: pt,
  Português: pt,
  Portugues: pt,

  // Italian
  it,
  Italian: it,
  Italiano: it,

  // Dutch
  nl,
  Dutch: nl,
  Nederlands: nl,

  // Japanese
  ja,
  Japanese: ja,
  "日本語": ja,

  // Korean
  ko,
  Korean: ko,
  "한국어": ko,

  // Arabic
  ar,
  Arabic: ar,
  "العربية": ar,

  // Turkish
  tr,
  Turkish: tr,
  Türkçe: tr,
  Turkce: tr,

  // Russian
  ru,
  Russian: ru,
  Русский: ru,

  // Polish
  pl,
  Polish: pl,
  Polski: pl,

  // Indonesian
  id,
  Indonesian: id,
  "Bahasa Indonesia": id,

  // Chinese
  zh,
  Chinese: zh,
  "Chinese (Simplified)": zh,
  "中文 (简体)": zh,
  "中文": zh,
};

/**
 * Returns a complete dictionary for the given language.
 * Any missing key strictly falls back to the English source string.
 */
export function getLocaleDictionary(languageName?: string | null): Record<TranslationKey, string> {
  const base: Record<string, string> = { ...en };
  if (!languageName) return base as Record<TranslationKey, string>;

  const langNormalized = languageName.trim();
  const langLower = langNormalized.toLowerCase();

  let selectedLocale: Record<string, string> | undefined = LOCALES[langNormalized] || LOCALES[langLower];

  if (!selectedLocale) {
    if (langLower.includes("german") || langLower.includes("deutsch") || langLower === "de") {
      selectedLocale = de;
    } else if (langLower.includes("hindi") || langLower.includes("हिन्दी") || langLower === "hi") {
      selectedLocale = hi;
    } else if (langLower.includes("spanish") || langLower.includes("español") || langLower.includes("es") || langLower.includes("espanol")) {
      selectedLocale = es;
    } else if (langLower.includes("french") || langLower.includes("français") || langLower.includes("fr") || langLower.includes("francais")) {
      selectedLocale = fr;
    } else if (langLower.includes("portuguese") || langLower.includes("português") || langLower.includes("pt") || langLower.includes("portugues")) {
      selectedLocale = pt;
    } else if (langLower.includes("italian") || langLower.includes("italiano") || langLower === "it") {
      selectedLocale = it;
    } else if (langLower.includes("dutch") || langLower.includes("nederlands") || langLower === "nl") {
      selectedLocale = nl;
    } else if (langLower.includes("japanese") || langLower.includes("日本語") || langLower === "ja") {
      selectedLocale = ja;
    } else if (langLower.includes("korean") || langLower.includes("한국어") || langLower === "ko") {
      selectedLocale = ko;
    } else if (langLower.includes("arabic") || langLower.includes("العربية") || langLower === "ar") {
      selectedLocale = ar;
    } else if (langLower.includes("turkish") || langLower.includes("türkçe") || langLower.includes("turkce") || langLower === "tr") {
      selectedLocale = tr;
    } else if (langLower.includes("russian") || langLower.includes("русский") || langLower === "ru") {
      selectedLocale = ru;
    } else if (langLower.includes("polish") || langLower.includes("polski") || langLower === "pl") {
      selectedLocale = pl;
    } else if (langLower.includes("indonesian") || langLower.includes("bahasa indonesia") || langLower === "id") {
      selectedLocale = id;
    } else if (langLower.includes("chinese") || langLower.includes("mandarin") || langLower.includes("中文") || langLower === "zh") {
      selectedLocale = zh;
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
