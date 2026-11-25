/**
 * MeshMat Global Languages Catalog (105+ Languages)
 *
 * Supports global multilingual onboarding, localized UI badges,
 * and Ralf Rangnick AI Tactical Advisor responses.
 */

export interface LanguageOption {
  id: string;          // ISO 639-1 code (e.g. "en", "de")
  code: string;        // Alias for id
  name: string;        // English name (e.g. "English", "German")
  englishName: string; // Alias for name
  nativeName: string;  // Native script name (e.g. "English", "Deutsch")
  label: string;       // Combined display label "Native (English)"
  region: string;      // Geographic / continental region
  direction?: "ltr" | "rtl";
  rtl?: boolean;       // True for RTL scripts (Arabic, Hebrew, Persian, Urdu, etc.)
}

interface RawLanguageDef {
  id: string;
  name: string;
  nativeName: string;
  region: string;
  rtl?: boolean;
}

const RAW_LANGUAGES: RawLanguageDef[] = [
  // =========================================================================
  // 1. PRIMARY EUROPEAN & GLOBAL FOOTBALL LANGUAGES (Cleanly Ordered at Top)
  // =========================================================================
  { id: "en", name: "English", nativeName: "English", region: "Global / Europe" },
  { id: "de", name: "German", nativeName: "Deutsch", region: "Europe" },
  { id: "es", name: "Spanish", nativeName: "Español", region: "Europe / Americas" },
  { id: "fr", name: "French", nativeName: "Français", region: "Europe / Africa" },
  { id: "pt", name: "Portuguese", nativeName: "Português", region: "Europe / Americas" },
  { id: "it", name: "Italian", nativeName: "Italiano", region: "Europe" },
  { id: "nl", name: "Dutch", nativeName: "Nederlands", region: "Europe" },
  { id: "ja", name: "Japanese", nativeName: "日本語", region: "East Asia" },
  { id: "ko", name: "Korean", nativeName: "한국어", region: "East Asia" },
  { id: "ar", name: "Arabic", nativeName: "العربية", region: "Middle East / North Africa", rtl: true },
  { id: "tr", name: "Turkish", nativeName: "Türkçe", region: "Europe / Middle East" },
  { id: "pl", name: "Polish", nativeName: "Polski", region: "Europe" },
  { id: "sv", name: "Swedish", nativeName: "Svenska", region: "Europe" },
  { id: "da", name: "Danish", nativeName: "Dansk", region: "Europe" },
  { id: "no", name: "Norwegian", nativeName: "Norsk", region: "Europe" },
  { id: "fi", name: "Finnish", nativeName: "Suomi", region: "Europe" },
  { id: "cs", name: "Czech", nativeName: "Čeština", region: "Europe" },
  { id: "el", name: "Greek", nativeName: "Ελληνικά", region: "Europe" },
  { id: "ro", name: "Romanian", nativeName: "Română", region: "Europe" },
  { id: "hu", name: "Hungarian", nativeName: "Magyar", region: "Europe" },
  { id: "uk", name: "Ukrainian", nativeName: "Українська", region: "Europe" },
  { id: "ru", name: "Russian", nativeName: "Русский", region: "Europe / Central Asia" },
  { id: "hr", name: "Croatian", nativeName: "Hrvatski", region: "Europe" },
  { id: "sr", name: "Serbian", nativeName: "Српски", region: "Europe" },
  { id: "sk", name: "Slovak", nativeName: "Slovenčina", region: "Europe" },
  { id: "bg", name: "Bulgarian", nativeName: "Български", region: "Europe" },
  { id: "sl", name: "Slovenian", nativeName: "Slovenščina", region: "Europe" },
  { id: "bs", name: "Bosnian", nativeName: "Bosanski", region: "Europe" },
  { id: "sq", name: "Albanian", nativeName: "Shqip", region: "Europe" },
  { id: "ca", name: "Catalan", nativeName: "Català", region: "Europe" },
  { id: "eu", name: "Basque", nativeName: "Euskara", region: "Europe" },
  { id: "gl", name: "Galician", nativeName: "Galego", region: "Europe" },
  { id: "cy", name: "Welsh", nativeName: "Cymraeg", region: "Europe" },
  { id: "ga", name: "Irish", nativeName: "Gaeilge", region: "Europe" },
  { id: "gd", name: "Scottish Gaelic", nativeName: "Gàidhlig", region: "Europe" },
  { id: "is", name: "Icelandic", nativeName: "Íslenska", region: "Europe" },
  { id: "mt", name: "Maltese", nativeName: "Malti", region: "Europe" },
  { id: "lb", name: "Luxembourgish", nativeName: "Lëtzebuergesch", region: "Europe" },
  { id: "et", name: "Estonian", nativeName: "Eesti", region: "Europe" },
  { id: "lv", name: "Latvian", nativeName: "Latviešu", region: "Europe" },
  { id: "lt", name: "Lithuanian", nativeName: "Lietuvių", region: "Europe" },
  { id: "mk", name: "Macedonian", nativeName: "Македонски", region: "Europe" },

  // =========================================================================
  // 2. MIDDLE EAST, NORTH AFRICA & CENTRAL ASIA
  // =========================================================================
  { id: "he", name: "Hebrew", nativeName: "עברית", region: "Middle East", rtl: true },
  { id: "fa", name: "Persian", nativeName: "فارسی", region: "Middle East", rtl: true },
  { id: "ku", name: "Kurdish", nativeName: "Kurdî / کوردی", region: "Middle East", rtl: true },
  { id: "ps", name: "Pashto", nativeName: "پښتو", region: "Central Asia", rtl: true },
  { id: "az", name: "Azerbaijani", nativeName: "Azərbaycan", region: "Central Asia" },
  { id: "kk", name: "Kazakh", nativeName: "Қазақша", region: "Central Asia" },
  { id: "uz", name: "Uzbek", nativeName: "Oʻzbekcha", region: "Central Asia" },
  { id: "tk", name: "Turkmen", nativeName: "Türkmençe", region: "Central Asia" },
  { id: "ky", name: "Kyrgyz", nativeName: "Кыргызча", region: "Central Asia" },
  { id: "tg", name: "Tajik", nativeName: "Тоҷикӣ", region: "Central Asia" },
  { id: "ka", name: "Georgian", nativeName: "ქართული", region: "Caucasus" },
  { id: "hy", name: "Armenian", nativeName: "Հայերեն", region: "Caucasus" },

  // =========================================================================
  // 3. EAST, SOUTHEAST & ASIA-PACIFIC
  // =========================================================================
  { id: "zh", name: "Chinese (Simplified)", nativeName: "中文 (简体)", region: "East Asia" },
  { id: "zh-tw", name: "Chinese (Traditional)", nativeName: "中文 (繁體)", region: "East Asia" },
  { id: "zh-yue", name: "Cantonese", nativeName: "粵語", region: "East Asia" },
  { id: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", region: "Southeast Asia" },
  { id: "ms", name: "Malay", nativeName: "Bahasa Melayu", region: "Southeast Asia" },
  { id: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", region: "Southeast Asia" },
  { id: "th", name: "Thai", nativeName: "ไทย", region: "Southeast Asia" },
  { id: "tl", name: "Filipino", nativeName: "Filipino / Tagalog", region: "Southeast Asia" },
  { id: "my", name: "Burmese", nativeName: "မြန်မာစာ", region: "Southeast Asia" },
  { id: "km", name: "Khmer", nativeName: "ភាសាខ្មែរ", region: "Southeast Asia" },
  { id: "lo", name: "Lao", nativeName: "ພາສາລາວ", region: "Southeast Asia" },
  { id: "mn", name: "Mongolian", nativeName: "Монгол хэл", region: "East Asia" },
  { id: "jv", name: "Javanese", nativeName: "Basa Jawa", region: "Southeast Asia" },
  { id: "su", name: "Sundanese", nativeName: "Basa Sunda", region: "Southeast Asia" },
  { id: "ceb", name: "Cebuano", nativeName: "Bisayâ", region: "Southeast Asia" },

  // =========================================================================
  // 4. AMERICAS & OCEANIA INDIGENOUS / REGIONAL
  // =========================================================================
  { id: "qu", name: "Quechua", nativeName: "Runa Simi", region: "South America" },
  { id: "gn", name: "Guarani", nativeName: "Avañe'ẽ", region: "South America" },
  { id: "ay", name: "Aymara", nativeName: "Aymar aru", region: "South America" },
  { id: "ht", name: "Haitian Creole", nativeName: "Kreyòl Ayisyen", region: "Caribbean" },
  { id: "haw", name: "Hawaiian", nativeName: "ʻŌlelo Hawaiʻi", region: "Oceania" },
  { id: "mi", name: "Maori", nativeName: "Te Reo Māori", region: "Oceania" },
  { id: "sm", name: "Samoan", nativeName: "Gagana Sāmoa", region: "Oceania" },
  { id: "to", name: "Tongan", nativeName: "Lea Fakatonga", region: "Oceania" },
  { id: "fj", name: "Fijian", nativeName: "Na Vosa Vakaviti", region: "Oceania" },
  { id: "pap", name: "Papiamento", nativeName: "Papiamentu", region: "Caribbean" },
  { id: "kl", name: "Greenlandic", nativeName: "Kalaallisut", region: "Americas / Europe" },

  // =========================================================================
  // 5. AFRICAN CONTINENTAL LANGUAGES
  // =========================================================================
  { id: "sw", name: "Swahili", nativeName: "Kiswahili", region: "East Africa" },
  { id: "yo", name: "Yoruba", nativeName: "Èdè Yorùbá", region: "West Africa" },
  { id: "ig", name: "Igbo", nativeName: "Asụsụ Igbo", region: "West Africa" },
  { id: "ha", name: "Hausa", nativeName: "Harshen Hausa", region: "West Africa" },
  { id: "am", name: "Amharic", nativeName: "አማርኛ", region: "East Africa" },
  { id: "om", name: "Oromo", nativeName: "Afaan Oromoo", region: "East Africa" },
  { id: "so", name: "Somali", nativeName: "Af-Soomaali", region: "East Africa" },
  { id: "ti", name: "Tigrinya", nativeName: "ትግርኛ", region: "East Africa" },
  { id: "zu", name: "Zulu", nativeName: "isiZulu", region: "Southern Africa" },
  { id: "xh", name: "Xhosa", nativeName: "isiXhosa", region: "Southern Africa" },
  { id: "af", name: "Afrikaans", nativeName: "Afrikaans", region: "Southern Africa" },
  { id: "sn", name: "Shona", nativeName: "chiShona", region: "Southern Africa" },
  { id: "wo", name: "Wolof", nativeName: "Wolof", region: "West Africa" },
  { id: "ln", name: "Lingala", nativeName: "Lingála", region: "Central Africa" },
  { id: "mg", name: "Malagasy", nativeName: "Fiteny Malagasy", region: "East Africa" },
  { id: "rw", name: "Kinyarwanda", nativeName: "Ikinyarwanda", region: "East Africa" },
  { id: "tn", name: "Tswana", nativeName: "Setswana", region: "Southern Africa" },
  { id: "st", name: "Sotho", nativeName: "Sesotho", region: "Southern Africa" },
  { id: "bm", name: "Bambara", nativeName: "Bamanankan", region: "West Africa" },
  { id: "ak", name: "Akan", nativeName: "Twi / Akan", region: "West Africa" },

  // =========================================================================
  // 6. SOUTH ASIAN REGIONAL LANGUAGES (Cleanly Placed in Lower Tier)
  // =========================================================================
  { id: "hi", name: "Hindi", nativeName: "हिन्दी", region: "South Asia" },
  { id: "bn", name: "Bengali", nativeName: "বাংলা", region: "South Asia" },
  { id: "ur", name: "Urdu", nativeName: "اردو", region: "South Asia", rtl: true },
  { id: "ta", name: "Tamil", nativeName: "தமிழ்", region: "South Asia" },
  { id: "te", name: "Telugu", nativeName: "తెలుగు", region: "South Asia" },
  { id: "mr", name: "Marathi", nativeName: "मराठी", region: "South Asia" },
  { id: "gu", name: "Gujarati", nativeName: "ગુજરાતી", region: "South Asia" },
  { id: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", region: "South Asia" },
  { id: "ml", name: "Malayalam", nativeName: "മലയാളം", region: "South Asia" },
  { id: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", region: "South Asia" },
  { id: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ", region: "South Asia" },
  { id: "as", name: "Assamese", nativeName: "অসমীয়া", region: "South Asia" },
  { id: "sd", name: "Sindhi", nativeName: "سنڌي", region: "South Asia", rtl: true },
  { id: "ne", name: "Nepali", nativeName: "नेपाली", region: "South Asia" },
  { id: "si", name: "Sinhala", nativeName: "සිංහල", region: "South Asia" },
  { id: "sa", name: "Sanskrit", nativeName: "संस्कृतम्", region: "South Asia" },
];

export const LANGUAGES: LanguageOption[] = RAW_LANGUAGES.map((l) => ({
  id: l.id,
  code: l.id,
  name: l.name,
  englishName: l.name,
  nativeName: l.nativeName,
  label: `${l.nativeName} (${l.name})`,
  region: l.region,
  direction: l.rtl ? "rtl" : "ltr",
  rtl: Boolean(l.rtl),
}));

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

    // Safely update document direction (RTL vs LTR)
    if (match) {
      const dir = match.rtl ? "rtl" : "ltr";
      document.documentElement.setAttribute("dir", dir);
      document.documentElement.setAttribute("lang", match.code);
    }

    window.dispatchEvent(
      new CustomEvent("meshmat:language_changed", {
        detail: { language: toStore, option: match },
      })
    );
  } catch {}
}

export function findLanguage(search: string): LanguageOption | undefined {
  if (!search) return undefined;
  const s = search.trim().toLowerCase();
  return LANGUAGES.find(
    (l) =>
      l.name.toLowerCase() === s ||
      l.englishName.toLowerCase() === s ||
      l.id.toLowerCase() === s ||
      l.code.toLowerCase() === s ||
      l.nativeName.toLowerCase() === s ||
      l.label.toLowerCase().includes(s)
  );
}
