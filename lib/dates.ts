import { DAYS, type Weekday } from "./types";

export const DEFAULT_TZ = "America/New_York";

/** Local calendar date (YYYY-MM-DD) for an instant in a time zone. */
export function dateKey(now: Date = new Date(), timeZone: string = DEFAULT_TZ): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const toUtc = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (k: string, n: number): string => fromUtc(toUtc(k) + n * 864e5);
export const daysBetween = (a: string, b: string): number => Math.round((toUtc(b) - toUtc(a)) / 864e5);
export const weekdayOf = (k: string): Weekday => DAYS[(new Date(toUtc(k)).getUTCDay() + 6) % 7] as Weekday;
export const isDateKey = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k) && fromUtc(toUtc(k)) === k;

export const shortDate = (k: string) => new Date(toUtc(k)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export const shortWeekday = (k: string) => new Date(toUtc(k)).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
export const longDate = (k: string) => new Date(toUtc(k)).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
/** A date key stored in Postgres as DATE, read back as midnight UTC. */
export const keyFromDbDate = (d: Date) => d.toISOString().slice(0, 10);
export const dbDateFromKey = (k: string) => new Date(`${k}T00:00:00.000Z`);
