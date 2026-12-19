import { num, r0, r1 } from "./format";
import type { IngredientData, Macros, RecipeData } from "./types";

export interface Totals extends Macros {
  g: number;
}

/** Batch totals: sum of every ingredient row. */
export function totals(r: Pick<RecipeData, "ingredients">): Totals {
  const t = { kcal: 0, p: 0, c: 0, f: 0, g: 0 };
  for (const i of r.ingredients) {
    t.kcal += num(i.kcal);
    t.p += num(i.protein);
    t.c += num(i.carbs);
    t.f += num(i.fat);
    t.g += num(i.grams);
  }
  return t;
}

/** Batch totals divided by servings (at least 1). */
export function perServing(r: Pick<RecipeData, "ingredients" | "servings">): Totals {
  const t = totals(r);
  const s = Math.max(1, num(r.servings));
  return { kcal: t.kcal / s, p: t.p / s, c: t.c / s, f: t.f / s, g: t.g / s };
}

/** Grams in one serving: cooked weight ÷ servings when known, else raw total ÷ servings. */
export function servingGrams(r: Pick<RecipeData, "ingredients" | "servings">, cookedWeightG?: number | null): { g: number; cooked: boolean } {
  const cw = num(cookedWeightG);
  const s = Math.max(1, num(r.servings));
  return cw > 0 ? { g: cw / s, cooked: true } : { g: totals(r).g / s, cooked: false };
}

export const MISMATCH_NOTE =
  "Listed calories and macros differ by more than 12% (fiber, alcohol, or rounding). The calorie column is used for totals.";

/** True when protein×4 + carbs×4 + fat×9 differs from kcal by more than 12%. */
export function macroMismatch(t: Macros): boolean {
  if (!t.kcal) return false;
  return Math.abs(t.p * 4 + t.c * 4 + t.f * 9 - t.kcal) / t.kcal > 0.12;
}

/** kcal implied by macros (4/4/9). */
export const impliedKcal = (m: Pick<Macros, "p" | "c" | "f">) => m.p * 4 + m.c * 4 + m.f * 9;

/** Scale a row's kcal and macros when its grams change. */
export function scaleIngredient(base: IngredientData, newGrams: number): IngredientData {
  const orig = num(base.grams);
  if (orig <= 0) return { ...base, grams: newGrams };
  const k = num(newGrams) / orig;
  return { ...base, grams: newGrams, kcal: r0(base.kcal * k), protein: r1(base.protein * k), carbs: r1(base.carbs * k), fat: r1(base.fat * k) };
}

/** Macros for a number of servings, rounded the way log entries store them. */
export function macrosFor(ps: Macros, servings: number): Macros {
  return { kcal: r0(ps.kcal * servings), p: r1(ps.p * servings), c: r1(ps.c * servings), f: r1(ps.f * servings) };
}

export const sumMacros = (list: Macros[]): Macros =>
  list.reduce((a, e) => ({ kcal: a.kcal + num(e.kcal), p: a.p + num(e.p), c: a.c + num(e.c), f: a.f + num(e.f) }), { kcal: 0, p: 0, c: 0, f: 0 });

/** Normalize one ingredient row (used for AI output and edits). */
export function normIngredient(i: Partial<IngredientData> & { name?: string }): IngredientData {
  return {
    item: String(i.item || i.name || "Ingredient").slice(0, 120),
    amount: String(i.amount || "").slice(0, 40),
    grams: r1(i.grams),
    kcal: r0(i.kcal),
    protein: r1(i.protein),
    carbs: r1(i.carbs),
    fat: r1(i.fat),
    edited: !!i.edited,
    sourceType: i.sourceType ?? "estimate",
    fdcId: i.fdcId ?? null,
  };
}

/** Quick add: if kcal is blank, compute it from macros. */
export function quickAddKcal(k: number, p: number, c: number, f: number): number {
  return r0(k || impliedKcal({ p, c, f }));
}
