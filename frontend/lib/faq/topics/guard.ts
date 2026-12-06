/**
 * UX-only daily guard for client-side coach requests.
 * The real rate limit is enforced on the backend server; this guard only
 * reduces unnecessary LLM calls in the browser and never claims security.
 */

export const DAILY_COACH_LIMIT = 3;
export const COACH_DAILY_STORAGE_KEY = "meshmat_faq_coach_daily";

export interface DailyCoachRecord {
  day: string;
  count: number;
}

export function getLocalDayKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function readDailyRecord(today: string): DailyCoachRecord {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return { day: today, count: 0 };
    }
    const raw = window.localStorage.getItem(COACH_DAILY_STORAGE_KEY);
    if (!raw) return { day: today, count: 0 };
    const parsed = JSON.parse(raw) as Partial<DailyCoachRecord>;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      parsed.day === today &&
      typeof parsed.count === "number" &&
      Number.isFinite(parsed.count) &&
      parsed.count >= 0
    ) {
      return { day: today, count: Math.floor(parsed.count) };
    }
    return { day: today, count: 0 };
  } catch {
    return { day: today, count: 0 };
  }
}

function writeDailyRecord(record: DailyCoachRecord): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(
      COACH_DAILY_STORAGE_KEY,
      JSON.stringify({ day: record.day, count: record.count })
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function getLocalCoachCount(now: Date = new Date()): number {
  return readDailyRecord(getLocalDayKey(now)).count;
}

export function canAskCoachToday(now: Date = new Date()): boolean {
  return getLocalCoachCount(now) < DAILY_COACH_LIMIT;
}

export function recordLocalCoachRequest(now: Date = new Date()): DailyCoachRecord {
  const today = getLocalDayKey(now);
  const current = readDailyRecord(today);
  const next: DailyCoachRecord = { day: today, count: current.count + 1 };
  writeDailyRecord(next);
  return next;
}
