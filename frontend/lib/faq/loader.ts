import { findLanguage } from "@/lib/languages";
import type { FaqEntry, FaqGroup, PartialFaqLocaleMap } from "./types";

const EN_LOADERS: Record<FaqGroup, () => Promise<FaqEntry[]>> = {
  GK: () => import("./content/en/gk").then((m) => m.entries),
  CB: () => import("./content/en/cb").then((m) => m.entries),
  FB: () => import("./content/en/fb").then((m) => m.entries),
  DM: () => import("./content/en/dm").then((m) => m.entries),
  CM: () => import("./content/en/cm").then((m) => m.entries),
  AM: () => import("./content/en/am").then((m) => m.entries),
  WIDE: () => import("./content/en/wide").then((m) => m.entries),
  ST: () => import("./content/en/st").then((m) => m.entries),
};

const LOCALE_GROUP_LOADERS: Record<
  string,
  Partial<Record<FaqGroup, () => Promise<PartialFaqLocaleMap>>>
> = {
  de: {
    GK: () => import("./content/de/gk").then((m) => m.overrides),
    CB: () => import("./content/de/cb").then((m) => m.overrides),
    FB: () => import("./content/de/fb").then((m) => m.overrides),
    DM: () => import("./content/de/dm").then((m) => m.overrides),
    CM: () => import("./content/de/cm").then((m) => m.overrides),
    AM: () => import("./content/de/am").then((m) => m.overrides),
    WIDE: () => import("./content/de/wide").then((m) => m.overrides),
    ST: () => import("./content/de/st").then((m) => m.overrides),
  },
};

export function resolveFaqLocaleCode(language?: string | null): string {
  if (!language) return "en";
  const found = findLanguage(language);
  if (found) return found.code;
  const trimmed = language.trim().toLowerCase();
  return trimmed || "en";
}

/**
 * Merges a partial locale override map onto the canonical English entries.
 * Order, entry count, kind, and id always come from English.
 */
export function mergeLocaleFaqEntries(
  enEntries: readonly FaqEntry[],
  localeOverrides?: PartialFaqLocaleMap | null
): FaqEntry[] {
  if (!localeOverrides) return [...enEntries];

  return enEntries.map((enEntry) => {
    const override = localeOverrides[enEntry.id];
    if (!override) return enEntry;

    const question =
      typeof override.question === "string" && override.question.trim().length > 0
        ? override.question
        : enEntry.question;

    const hasAnswerOverride =
      enEntry.kind !== "others" &&
      (typeof override.answer === "string"
        ? override.answer.trim().length > 0
        : Array.isArray(override.answer) && override.answer.length > 0);

    return {
      id: enEntry.id,
      kind: enEntry.kind,
      question,
      answer: hasAnswerOverride && override.answer !== undefined ? override.answer : enEntry.answer,
    };
  });
}

export async function loadFaqGroup(
  group: FaqGroup,
  locale?: string | null,
  customLocaleLoader?: (
    code: string,
    group: FaqGroup
  ) => Promise<PartialFaqLocaleMap | null | undefined>
): Promise<FaqEntry[]> {
  const enLoader = EN_LOADERS[group];
  const enEntries = await enLoader();

  const code = resolveFaqLocaleCode(locale);
  if (code === "en") {
    return [...enEntries];
  }

  let overrides: PartialFaqLocaleMap | null | undefined = null;
  try {
    if (customLocaleLoader) {
      overrides = await customLocaleLoader(code, group);
    } else {
      const groupLoader = LOCALE_GROUP_LOADERS[code]?.[group];
      if (groupLoader) {
        overrides = await groupLoader();
      }
    }
  } catch {
    overrides = null;
  }

  return mergeLocaleFaqEntries(enEntries, overrides);
}
