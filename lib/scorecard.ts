import { addDays } from "./dates";
import { sumMacros } from "./nutrition";
import type { Macros } from "./types";

export interface DayStat {
  t: Macros;
  T: Macros;
  on: boolean;
}

/** On target: at least one item, kcal within ±10% and protein ≥ 90% of that day's targets. */
export function dayStats(entries: Macros[], T: Macros): DayStat | null {
  if (!entries.length) return null;
  const t = sumMacros(entries);
  return { t, T, on: Math.abs(t.kcal - T.kcal) <= T.kcal * 0.1 && t.p >= T.p * 0.9 };
}

export type StatFor = (dk: string) => DayStat | null;

export interface Scorecard {
  days: string[];
  stats: (DayStat | null)[];
  onDays: number;
  loggedDays: number;
  streak: number;
  avgKcal: number;
  avgProtein: number;
}

/** Last 7 days not counting today; streak ends today if today is already on target, else yesterday. */
export function scorecard(today: string, statFor: StatFor, maxStreak = 400): Scorecard {
  const days: string[] = [];
  for (let i = 7; i >= 1; i--) days.push(addDays(today, -i));
  const stats = days.map(statFor);
  const logged = stats.filter((s): s is DayStat => !!s);
  const onDays = logged.filter((s) => s.on).length;
  const avgKcal = logged.length ? logged.reduce((a, s) => a + s.t.kcal, 0) / logged.length : 0;
  const avgProtein = logged.length ? logged.reduce((a, s) => a + s.t.p, 0) / logged.length : 0;
  let streak = 0;
  const td = statFor(today);
  if (td && td.on) streak++;
  for (let i = 1; i < maxStreak; i++) {
    const s = statFor(addDays(today, -i));
    if (s && s.on) streak++;
    else break;
  }
  return { days, stats, onDays, loggedDays: logged.length, streak, avgKcal, avgProtein };
}
