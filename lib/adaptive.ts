import { addDays } from "./dates";
import { r0 } from "./format";
import type { StatFor } from "./scorecard";
import type { Goal, Macros, WeighInData } from "./types";

export interface WindowAvg {
  avg: number;
  n: number;
}

/** Mean of weigh-ins in [end − (n−1), end]. */
export function avgWindow(h: WeighInData[], endKey: string, n = 7): WindowAvg | null {
  const start = addDays(endKey, -(n - 1));
  const pts = h.filter((x) => x.date >= start && x.date <= endKey);
  return pts.length ? { avg: pts.reduce((a, x) => a + x.weightLb, 0) / pts.length, n: pts.length } : null;
}

/** One 7-day-average point per day from `from` to `today`, once any weigh-in exists. */
export function trendPoints(h: WeighInData[], from: string, today: string): { date: string; v: number }[] {
  const out: { date: string; v: number }[] = [];
  for (let k = from; k <= today; k = addDays(k, 1)) {
    const a = avgWindow(h, k, 7);
    if (a) out.push({ date: k, v: a.avg });
  }
  return out;
}

export type Adaptive =
  | { ready: false; recent: number }
  | { ready: true; ratePct: number; adj: number; why: string; goal: Goal; adherent: boolean; onDays: number; loggedDays: number };

export function adaptive(h: WeighInData[], today: string, goal: Goal, statFor: StatFor): Adaptive {
  const now = avgWindow(h, today, 7);
  const then = avgWindow(h, addDays(today, -14), 7);
  const recent = h.filter((x) => x.date >= addDays(today, -20) && x.date <= today).length;
  if (!now || !then || now.n < 3 || then.n < 3) return { ready: false, recent };
  const ratePct = ((now.avg - then.avg) / then.avg / 2) * 100;
  let onDays = 0;
  let loggedDays = 0;
  for (let i = 1; i <= 14; i++) {
    const s = statFor(addDays(today, -i));
    if (s) {
      loggedDays++;
      if (s.on) onDays++;
    }
  }
  let adj = 0;
  let why = "";
  if (goal === "cut") {
    if (ratePct > -0.25) { adj = -150; why = "Your trend weight has barely moved in two weeks, so a small cut should restart progress."; }
    else if (ratePct < -1.2) { adj = 150; why = "You're losing faster than 1.2% of body weight a week, which risks muscle loss. A little more food keeps it steady."; }
  } else if (goal === "gain") {
    if (ratePct < 0.1) { adj = 150; why = "Your trend weight isn't climbing, so a bit more food should support muscle gain."; }
    else if (ratePct > 0.75) { adj = -100; why = "You're gaining faster than needed, which tends to add more fat than muscle."; }
  } else {
    if (ratePct > 0.3) { adj = -150; why = "You're drifting up while trying to maintain."; }
    else if (ratePct < -0.3) { adj = 150; why = "You're drifting down while trying to maintain."; }
  }
  return { ready: true, ratePct, adj, why, goal, adherent: onDays >= 8, onDays, loggedDays };
}

/** Apply an adaptive change: protein fixed; carbs += adj×0.7/4; fat += adj×0.3/9. */
export function shiftTargets(t: Macros, adj: number): Macros {
  return { kcal: r0(t.kcal + adj), p: t.p, c: Math.max(0, r0(t.c + (adj * 0.7) / 4)), f: Math.max(0, r0(t.f + (adj * 0.3) / 9)) };
}

export const ADAPT_APPLY_SNOOZE_DAYS = 14;
export const ADAPT_NOT_NOW_DAYS = 7;
