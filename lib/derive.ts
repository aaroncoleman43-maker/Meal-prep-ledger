/** Pure helpers that turn the loaded app data into what screens show. No React, no database. */
import { addDays, weekdayOf } from "./dates";
import { perServing, sumMacros } from "./nutrition";
import { dayStats, type DayStat } from "./scorecard";
import { targetsFor, targetsForWeekday, type DayTypeSources } from "./targets";
import { emptyMeta, SLOTS, type DayType, type LogEntryData, type Macros, type PlanSlotData, type RecipeData, type RecipeMeta, type TargetSet, type Weekday } from "./types";

export interface CoreData {
  today: string;
  targets: TargetSet;
  recipes: RecipeData[];
  meta: Record<string, RecipeMeta>;
  plan: PlanSlotData[];
  weekdayTypes: Partial<Record<Weekday, DayType>>;
  overrides: Record<string, DayType>;
  log: LogEntryData[];
}

export const metaOf = (d: Pick<CoreData, "meta">, id: string): RecipeMeta => d.meta[id] ?? emptyMeta();
export const leftOf = (d: Pick<CoreData, "meta">, id: string) => {
  const m = metaOf(d, id);
  return m.batchRemaining && m.batchRemaining > 0 ? m.batchRemaining : 0;
};

/** Favorites first, then mine newest first, then examples. */
export function orderedRecipes(d: Pick<CoreData, "recipes" | "meta">): RecipeData[] {
  return [...d.recipes].sort((a, b) => Number(metaOf(d, b.id).favorite) - Number(metaOf(d, a.id).favorite));
}

export const dtSources = (d: Pick<CoreData, "overrides" | "weekdayTypes">): DayTypeSources => ({ overrides: d.overrides, weekdayTypes: d.weekdayTypes });
export const targetsOn = (d: CoreData, dk: string) => targetsFor(dk, d.targets, dtSources(d));
export const targetsOnWeekday = (d: CoreData, w: Weekday) => targetsForWeekday(w, d.targets, d.weekdayTypes);

export function entriesByDay(log: LogEntryData[]): Map<string, LogEntryData[]> {
  const m = new Map<string, LogEntryData[]>();
  for (const e of log) m.set(e.date, [...(m.get(e.date) ?? []), e]);
  return m;
}

export function statFor(d: CoreData, byDay = entriesByDay(d.log)) {
  return (dk: string): DayStat | null => dayStats(byDay.get(dk) ?? [], targetsOn(d, dk));
}

export const recipeById = (d: Pick<CoreData, "recipes">, id: string | null | undefined) => (id ? d.recipes.find((r) => r.id === id) ?? null : null);

export function planFor(d: CoreData, w: Weekday) {
  return SLOTS.flatMap((s) => {
    const p = d.plan.find((x) => x.weekday === w && x.slot === s);
    const r = p ? recipeById(d, p.recipeId) : null;
    return p && r ? [{ slot: s, recipe: r, servings: p.servings }] : [];
  });
}

export function planDayTotals(d: CoreData, w: Weekday): Macros {
  return sumMacros(planFor(d, w).map((x) => {
    const ps = perServing(x.recipe);
    return { kcal: ps.kcal * x.servings, p: ps.p * x.servings, c: ps.c * x.servings, f: ps.f * x.servings };
  }));
}

/** Favorites, then up to 6 recent recipes from the last 14 days (max 8 chips). */
export function quickChips(d: CoreData) {
  const favs = orderedRecipes(d).filter((r) => metaOf(d, r.id).favorite);
  const seen = new Set(favs.map((r) => r.id));
  const recents: RecipeData[] = [];
  const byDay = entriesByDay(d.log);
  for (let i = 0; i < 14 && recents.length < 6; i++) {
    const day = [...(byDay.get(addDays(d.today, -i)) ?? [])].reverse();
    for (const e of day) {
      const r = recipeById(d, e.recipeId);
      if (r && !seen.has(r.id) && recents.length < 6) { seen.add(r.id); recents.push(r); }
    }
  }
  return [...favs.map((r) => ({ r, star: true })), ...recents.slice(0, Math.max(0, 8 - favs.length)).map((r) => ({ r, star: false }))];
}

export const todayWeekday = (d: Pick<CoreData, "today">) => weekdayOf(d.today);

export interface PrepBatch { recipe: RecipeData; servings: number; mult: number }
export function planBatches(d: CoreData): PrepBatch[] {
  const need = new Map<string, number>();
  for (const p of d.plan) if (recipeById(d, p.recipeId)) need.set(p.recipeId, (need.get(p.recipeId) ?? 0) + p.servings);
  return [...need.entries()].map(([id, servings]) => {
    const recipe = recipeById(d, id)!;
    return { recipe, servings, mult: servings / Math.max(1, recipe.servings) };
  });
}

/** Fallback when the AI timeline fails: each recipe's steps in order, longest cook first. */
export function localTimeline(batches: PrepBatch[]) {
  const tasks: { start: number; minutes: number; recipe: string; task: string; kind: "active" | "passive" }[] = [];
  tasks.push({ start: 0, minutes: 10, recipe: "All", task: "Preheat the oven if needed, clear counters, and set out containers, a scale and cutting boards.", kind: "active" });
  let t = 10;
  for (const b of [...batches].sort((x, y) => (y.recipe.cookMinutes || 0) - (x.recipe.cookMinutes || 0)))
    for (const s of b.recipe.steps) {
      tasks.push({ start: t, minutes: s.minutes || 5, recipe: b.recipe.name, task: (s.title ? s.title + ": " : "") + s.text, kind: "active" });
      t += s.minutes || 5;
    }
  tasks.push({ start: t, minutes: 15, recipe: "All", task: "Cool everything, portion into containers by weight, and label each one.", kind: "active" });
  return { totalMinutes: t + 15, tasks, tips: [] as string[] };
}
