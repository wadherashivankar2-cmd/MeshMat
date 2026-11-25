/**
 * MeshMat Global Languages Catalog (55+ Languages)
 *
 * Supports global multilingual onboarding, localized UI badges,
 * and Ralf Rangnick AI Tactical Advisor responses.
 */

export interface LanguageOption {
  id: string;
  name: string;
  nativeName: string;
  label: string;
  region?: string;
  direction?: "ltr" | "rtl";
}

export const LANGUAGES: LanguageOption[] = [
  // Core Global Football & Continental Languages (Cleanly Ordered at Top)
  { id: "en", name: "English", nativeName: "English", label: "English (English)" },
  { id: "de", name: "German", nativeName: "Deutsch", label: "Deutsch (German)" },
  { id: "es", name: "Spanish", nativeName: "Español", label: "Español (Spanish)" },
  { id: "fr", name: "French", nativeName: "Français", label: "Français (French)" },
  { id: "pt", name: "Portuguese", nativeName: "Português", label: "Português (Portuguese)" },
  { id: "it", name: "Italian", nativeName: "Italiano", label: "Italiano (Italian)" },
  { id: "nl", name: "Dutch", nativeName: "Nederlands", label: "Nederlands (Dutch)" },
  { id: "ja", name: "Japanese", nativeName: "日本語", label: "日本語 (Japanese)" },
  { id: "ko", name: "Korean", nativeName: "한국어", label: "한국어 (Korean)" },
  { id: "zh", name: "Mandarin Chinese", nativeName: "中文 (普通话)", label: "中文 - 普通话 (Mandarin Chinese)" },
  { id: "zh-yue", name: "Cantonese", nativeName: "粵語", label: "粵語 (Cantonese)" },
  { id: "tr", name: "Turkish", nativeName: "Türkçe", label: "Türkçe (Turkish)" },
  { id: "sv", name: "Swedish", nativeName: "Svenska", label: "Svenska (Swedish)" },
  { id: "no", name: "Norwegian", nativeName: "Norsk", label: "Norsk (Norwegian)" },
  { id: "da", name: "Danish", nativeName: "Dansk", label: "Dansk (Danish)" },
  { id: "fi", name: "Finnish", nativeName: "Suomi", label: "Suomi (Finnish)" },
  { id: "pl", name: "Polish", nativeName: "Polski", label: "Polski (Polish)" },
  { id: "hr", name: "Croatian", nativeName: "Hrvatski", label: "Hrvatski (Croatian)" },
  { id: "sr", name: "Serbian", nativeName: "Српски", label: "Српски (Serbian)" },
  { id: "cs", name: "Czech", nativeName: "Čeština", label: "Čeština (Czech)" },
  { id: "ro", name: "Romanian", nativeName: "Română", label: "Română (Romanian)" },
  { id: "hu", name: "Hungarian", nativeName: "Magyar", label: "Magyar (Hungarian)" },
  { id: "el", name: "Greek", nativeName: "Ελληνικά", label: "Ελληνικά (Greek)" },
  { id: "ru", name: "Russian", nativeName: "Русский", label: "Русский (Russian)" },
  { id: "uk", name: "Ukrainian", nativeName: "Українська", label: "Українська (Ukrainian)" },
  { id: "ar", name: "Arabic", nativeName: "العربية", label: "العربية (Arabic)", direction: "rtl" },
  { id: "he", name: "Hebrew", nativeName: "עברית", label: "עברית (Hebrew)", direction: "rtl" },
  { id: "fa", name: "Persian (Farsi)", nativeName: "فارسی", label: "فارسی (Persian - Farsi)", direction: "rtl" },
  { id: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", label: "Bahasa Indonesia (Indonesian)" },
  { id: "ms", name: "Malay", nativeName: "Bahasa Melayu", label: "Bahasa Melayu (Malay)" },
  { id: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", label: "Tiếng Việt (Vietnamese)" },
  { id: "th", name: "Thai", nativeName: "ไทย", label: "ไทย (Thai)" },
  { id: "tl", name: "Tagalog", nativeName: "Tagalog", label: "Tagalog (Tagalog)" },
  { id: "sw", name: "Swahili", nativeName: "Kiswahili", label: "Kiswahili (Swahili)" },
  { id: "yo", name: "Yoruba", nativeName: "Èdè Yorùbá", label: "Èdè Yorùbá (Yoruba)" },
  { id: "ig", name: "Igbo", nativeName: "Asụsụ Igbo", label: "Asụsụ Igbo (Igbo)" },
  { id: "ha", name: "Hausa", nativeName: "Harshen Hausa", label: "Harshen Hausa (Hausa)" },
  { id: "am", name: "Amharic", nativeName: "አማርኛ", label: "አማርኛ (Amharic)" },
  { id: "zu", name: "Zulu", nativeName: "isiZulu", label: "isiZulu (Zulu)" },
  { id: "ca", name: "Catalan", nativeName: "Català", label: "Català (Catalan)" },
  { id: "eu", name: "Basque", nativeName: "Euskara", label: "Euskara (Basque)" },
  { id: "gl", name: "Galician", nativeName: "Galego", label: "Galego (Galician)" },
  { id: "kk", name: "Kazakh", nativeName: "Қазақ тілі", label: "Қазақ тілі (Kazakh)" },
  { id: "uz", name: "Uzbek", nativeName: "Oʻzbekcha", label: "Oʻzbekcha (Uzbek)" },
  { id: "az", name: "Azerbaijani", nativeName: "Azərbaycan dili", label: "Azərbaycan dili (Azerbaijani)" },
  { id: "ka", name: "Georgian", nativeName: "ქართული", label: "ქართული (Georgian)" },

  // South Asian Regional Languages (Cleanly Grouped Lower in Catalog)
  { id: "hi", name: "Hindi", nativeName: "हिन्दी", label: "हिन्दी (Hindi)" },
  { id: "bn", name: "Bengali", nativeName: "বাংলা", label: "বাংলা (Bengali)" },
  { id: "ta", name: "Tamil", nativeName: "தமிழ்", label: "தமிழ் (Tamil)" },
  { id: "te", name: "Telugu", nativeName: "తెలుగు", label: "తెలుగు (Telugu)" },
  { id: "mr", name: "Marathi", nativeName: "मराठी", label: "मराठी (Marathi)" },
  { id: "gu", name: "Gujarati", nativeName: "ગુજરાતી", label: "ગુજરાતી (Gujarati)" },
  { id: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", label: "ಕನ್ನಡ (Kannada)" },
  { id: "ml", name: "Malayalam", nativeName: "മലയാളം", label: "മലയാളം (Malayalam)" },
  { id: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", label: "ਪੰਜਾਬੀ (Punjabi)" },
  { id: "ur", name: "Urdu", nativeName: "اردو", label: "اردو (Urdu)", direction: "rtl" },
  { id: "ne", name: "Nepali", nativeName: "नेपाली", label: "नेपाली (Nepali)" },
  { id: "si", name: "Sinhala", nativeName: "සිංහල", label: "සිංහල (Sinhala)" },
];

export const DEFAULT_LANGUAGE: LanguageOption = LANGUAGES[0]; // English

export function getStoredLanguage(): string {
  if (typeof window === "undefined") {
    return DEFAULT_LANGUAGE.name;
  }
  try {
    const raw = localStorage.getItem("meshmat:v2:store");
    if (!raw) return DEFAULT_LANGUAGE.name;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.language) return DEFAULT_LANGUAGE.name;
    const match = findLanguage(parsed.language);
    return match ? match.name : parsed.language;
  } catch {
    return DEFAULT_LANGUAGE.name;
  }
}

export function setStoredLanguage(langNameOrId: string): void {
  if (typeof window === "undefined") return;
  try {
    const match = findLanguage(langNameOrId);
    const toStore = match ? match.name : langNameOrId;
    const raw = localStorage.getItem("meshmat:v2:store");
    const current = raw ? JSON.parse(raw) : { version: 2 };
    const next = { ...current, language: toStore };
    localStorage.setItem("meshmat:v2:store", JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("meshmat:language_changed", { detail: { language: toStore } }));
  } catch {}
}

export function findLanguage(search: string): LanguageOption | undefined {
  if (!search) return undefined;
  const s = search.trim().toLowerCase();
  return LANGUAGES.find(
    (l) =>
      l.name.toLowerCase() === s ||
      l.id.toLowerCase() === s ||
      l.nativeName.toLowerCase() === s ||
      l.label.toLowerCase().includes(s)
  );
}
