export const FAQ_GROUPS = [
  "GK",
  "CB",
  "FB",
  "DM",
  "CM",
  "AM",
  "WIDE",
  "ST",
] as const;

export type FaqGroup = (typeof FAQ_GROUPS)[number];

export const FILLED_GROUPS: readonly FaqGroup[] = [
  "GK",
  "CB",
  "FB",
  "DM",
  "CM",
  "AM",
  "WIDE",
  "ST",
] as const;

export type FaqKind = "position" | "improve" | "roles" | "others";

export const EXPECTED_ENTRY_ORDER: readonly FaqKind[] = [
  "position",
  "position",
  "position",
  "position",
  "position",
  "improve",
  "improve",
  "roles",
  "roles",
  "others",
] as const;

export interface FaqEntry {
  id: string;
  kind: FaqKind;
  question: string;
  answer: string | string[];
}

export type PartialFaqLocaleMap = Partial<Record<string, Partial<FaqEntry>>>;
