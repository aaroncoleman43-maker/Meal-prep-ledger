import { perServing } from "./nutrition";
import type { Macros, RecipeData, Slot, Weekday } from "./types";

type Rec = Pick<RecipeData, "id" | "ingredients" | "servings">;

export interface FitResult {
  score: number;
  choice: number[];
  acc: Macros;
}

const SERVING_OPTS: number[] = [];
for (let s = 0.5; s <= 2.5001; s += 0.25) SERVING_OPTS.push(Math.round(s * 100) / 100);

/** Brute-force servings 0.5…2.5 per slot so the day lands closest to T. */
export function fitDay(items: Rec[], T: Macros): FitResult {
  const ps = items.map((r) => perServing(r));
  let best: FitResult | null = null;
  const choice: number[] = [];
  const rec = (i: number, acc: Macros) => {
    if (i === items.length) {
      const sc =
        3 * ((acc.kcal - T.kcal) / T.kcal) ** 2 +
        2.5 * ((acc.p - T.p) / Math.max(1, T.p)) ** 2 +
        ((acc.c - T.c) / Math.max(1, T.c)) ** 2 +
        ((acc.f - T.f) / Math.max(1, T.f)) ** 2 +
        0.03 * choice.reduce((a, s) => a + (s - 1) ** 2, 0);
      if (!best || sc < best.score) best = { score: sc, choice: [...choice], acc: { ...acc } };
      return;
    }
    const p = ps[i]!;
    for (const s of SERVING_OPTS) {
      choice.push(s);
      rec(i + 1, { kcal: acc.kcal + p.kcal * s, p: acc.p + p.p * s, c: acc.c + p.c * s, f: acc.f + p.f * s });
      choice.pop();
    }
  };
  rec(0, { kcal: 0, p: 0, c: 0, f: 0 });
  return best ?? { score: 0, choice: [], acc: { kcal: 0, p: 0, c: 0, f: 0 } };
}

export interface AutofillPick {
  slot: Slot;
  a: Rec;
  b?: Rec | null;
}

export interface AutofillResult {
  slots: { weekday: Weekday; slot: Slot; recipeId: string; servings: number }[];
  /** Average distance from calorie targets, in percent. */
  avgPct: number;
  suggestMore: boolean;
}

/** Fill only the chosen slots on the chosen days; alternates go on every other selected day. */
export function autofillWeek(picks: AutofillPick[], days: Weekday[], targetsFor: (d: Weekday) => Macros): AutofillResult {
  const slots: AutofillResult["slots"] = [];
  const report: number[] = [];
  days.forEach((d, idx) => {
    const items = picks.map((p) => ({ slot: p.slot, r: p.b && idx % 2 ? p.b : p.a }));
    const T = targetsFor(d);
    const best = fitDay(items.map((i) => i.r), T);
    items.forEach((it, i) => slots.push({ weekday: d, slot: it.slot, recipeId: it.r.id, servings: best.choice[i] ?? 1 }));
    report.push(Math.abs(best.acc.kcal - T.kcal) / T.kcal);
  });
  const avgPct = report.length ? (report.reduce((a, b) => a + b, 0) / report.length) * 100 : 0;
  return { slots, avgPct, suggestMore: avgPct > 8 };
}

export interface FinishOption {
  recipe: Rec;
  servings: number;
  score: number;
  left: number;
  ps: Macros;
}

/** Rank recipes for the rest of today. `leftFor` gives leftover servings in the fridge. */
export function finishOptions(T: Macros, eaten: Macros, recipes: Rec[], leftFor: (id: string) => number) {
  const rem: Macros = { kcal: T.kcal - eaten.kcal, p: T.p - eaten.p, c: T.c - eaten.c, f: T.f - eaten.f };
  if (rem.kcal < 120) return { rem, opts: [] as FinishOption[] };
  const out: FinishOption[] = [];
  for (const r of recipes) {
    const ps = perServing(r);
    if (!ps.kcal) continue;
    const left = leftFor(r.id);
    let best: { sc: number; s: number } | null = null;
    for (let i = 1; i <= 10; i++) {
      const s = i * 0.25;
      const k = ps.kcal * s;
      if (k > rem.kcal * 1.06) break;
      const sc =
        1.0 * ((rem.kcal - k) / T.kcal) ** 2 +
        3 * (Math.max(0, rem.p - ps.p * s) / Math.max(1, T.p)) ** 2 +
        1.5 * (Math.max(0, ps.f * s - Math.max(0, rem.f)) / Math.max(1, T.f)) ** 2 +
        1 * (Math.max(0, ps.c * s - Math.max(0, rem.c)) / Math.max(1, T.c)) ** 2;
      if (!best || sc < best.sc) best = { sc, s };
    }
    if (best) {
      if (left >= best.s) best.sc *= 0.7;
      out.push({ recipe: r, servings: best.s, score: best.sc, left, ps });
    }
  }
  out.sort((a, b) => a.score - b.score);
  return { rem, opts: out.slice(0, 3) };
}
