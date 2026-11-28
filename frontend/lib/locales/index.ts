/**
 * MeshMat Locales Hub (Lazy / Dynamic Loading)
 *
 * Only EN is bundled synchronously as the canonical fallback.
 * All 15 additional full translation packs load dynamically on demand via import(),
 * keeping initial First Load JS minimal.
 */

import { en, TranslationKey } from "./en";

export { en };
export type { TranslationKey };

const LOADED_LOCALES: Record<string, Record<string, string>> = {
  en,
};

function resolveLocaleCode(languageName?: string | null): string {
  if (!languageName) return "en";
  const l = languageName.trim().toLowerCase();
  if (l === "en" || l === "english") return "en";
  if (l === "de" || l.includes("german") || l.includes("deutsch")) return "de";
  if (l === "hi" || l.includes("hindi") || l.includes("हिन्दी")) return "hi";
  if (l === "es" || l.includes("spanish") || l.includes("español") || l.includes("espanol")) return "es";
  if (l === "fr" || l.includes("french") || l.includes("français") || l.includes("francais")) return "fr";
  if (l === "pt" || l.includes("portuguese") || l.includes("português") || l.includes("portugues")) return "pt";
  if (l === "it" || l.includes("italian") || l.includes("italiano")) return "it";
  if (l === "nl" || l.includes("dutch") || l.includes("nederlands")) return "nl";
  if (l === "ja" || l.includes("japanese") || l.includes("日本語")) return "ja";
  if (l === "ko" || l.includes("korean") || l.includes("한국어")) return "ko";
  if (l === "ar" || l.includes("arabic") || l.includes("العربية")) return "ar";
  if (l === "tr" || l.includes("turkish") || l.includes("türkçe") || l.includes("turkce")) return "tr";
  if (l === "ru" || l.includes("russian") || l.includes("русский")) return "ru";
  if (l === "pl" || l.includes("polish") || l.includes("polski")) return "pl";
  if (l === "id" || l.includes("indonesian") || l.includes("bahasa indonesia")) return "id";
  if (l === "zh" || l.includes("chinese (simplified)") || l.includes("中文 (简体)") || l === "chinese" || l === "中文") return "zh";
  if (l === "bn" || l.includes("bengali") || l.includes("বাংলা")) return "bn";
  if (l === "ta" || l.includes("tamil") || l.includes("தமிழ்")) return "ta";
  if (l === "te" || l.includes("telugu") || l.includes("తెలుగు")) return "te";
  if (l === "mr" || l.includes("marathi") || l.includes("मराठी")) return "mr";
  if (l === "gu" || l.includes("gujarati") || l.includes("ગુજરાતી")) return "gu";
  if (l === "kn" || l.includes("kannada") || l.includes("ಕನ್ನಡ")) return "kn";
  if (l === "ml" || l.includes("malayalam") || l.includes("മലയാളം")) return "ml";
  if (l === "pa" || l.includes("punjabi") || l.includes("ਪੰਜਾਬੀ")) return "pa";
  if (l === "ur" || l.includes("urdu") || l.includes("اردو")) return "ur";
  if (l === "th" || l.includes("thai") || l.includes("ไทย")) return "th";
  return "en";
}

export type LocaleStatus = "machine";

export const LOCALE_REGISTRY: Record<string, { status?: LocaleStatus }> = {
  bn: { status: "machine" },
  ta: { status: "machine" },
  te: { status: "machine" },
  mr: { status: "machine" },
  gu: { status: "machine" },
  kn: { status: "machine" },
  ml: { status: "machine" },
  pa: { status: "machine" },
  ur: { status: "machine" },
  th: { status: "machine" },
};

export function getLocaleStatus(languageName?: string | null): LocaleStatus | undefined {
  const code = resolveLocaleCode(languageName);
  return LOCALE_REGISTRY[code]?.status;
}

const LOCALE_LOADERS: Record<string, () => Promise<Record<string, string>>> = {
  de: () => import("./de").then((m) => m.de),
  hi: () => import("./hi").then((m) => m.hi),
  es: () => import("./es").then((m) => m.es),
  fr: () => import("./fr").then((m) => m.fr),
  pt: () => import("./pt").then((m) => m.pt),
  it: () => import("./it").then((m) => m.it),
  nl: () => import("./nl").then((m) => m.nl),
  ja: () => import("./ja").then((m) => m.ja),
  ko: () => import("./ko").then((m) => m.ko),
  ar: () => import("./ar").then((m) => m.ar),
  tr: () => import("./tr").then((m) => m.tr),
  ru: () => import("./ru").then((m) => m.ru),
  pl: () => import("./pl").then((m) => m.pl),
  id: () => import("./id").then((m) => m.id),
  zh: () => import("./zh").then((m) => m.zh),
  bn: () => import("./bn").then((m) => m.bn),
  ta: () => import("./ta").then((m) => m.ta),
  te: () => import("./te").then((m) => m.te),
  mr: () => import("./mr").then((m) => m.mr),
  gu: () => import("./gu").then((m) => m.gu),
  kn: () => import("./kn").then((m) => m.kn),
  ml: () => import("./ml").then((m) => m.ml),
  pa: () => import("./pa").then((m) => m.pa),
  ur: () => import("./ur").then((m) => m.ur),
  th: () => import("./th").then((m) => m.th),
};

/**
 * Dynamically loads the locale pack if not already cached.
 */
export async function loadLocaleDictionary(
  languageName?: string | null
): Promise<Record<TranslationKey, string>> {
  const code = resolveLocaleCode(languageName);
  if (code !== "en" && !LOADED_LOCALES[code] && LOCALE_LOADERS[code]) {
    try {
      const dict = await LOCALE_LOADERS[code]();
      LOADED_LOCALES[code] = dict;
    } catch {
      // Fallback safely to English
    }
  }
  return getLocaleDictionary(languageName);
}

/**
 * Returns a complete dictionary for the given language synchronously from cache.
 * Any missing key strictly falls back to the English source string.
 */
export function getLocaleDictionary(languageName?: string | null): Record<TranslationKey, string> {
  const base: Record<string, string> = { ...en };
  const code = resolveLocaleCode(languageName);
  const selectedLocale = LOADED_LOCALES[code];

  if (selectedLocale && code !== "en") {
    for (const [k, v] of Object.entries(selectedLocale)) {
      if (v) {
        base[k] = v;
      }
    }
  }

  return base as Record<TranslationKey, string>;
}
