import "server-only";
import { addDays, dateKey, dbDateFromKey, keyFromDbDate } from "@/lib/dates";
import { DEFAULT_TARGETS } from "@/lib/targets";
import type { Activity, DayType, Goal, LogEntryData, Macros, PlanSlotData, RecipeData, RecipeMeta, Sex, Slot, TargetSet, Weekday, WeighInData } from "@/lib/types";
import type { KitchenProfileData } from "@/lib/prompts";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "./db";

export const recipeInclude = { ingredients: { orderBy: { position: "asc" } }, steps: { orderBy: { position: "asc" } } } as const;
type RecipeRow = Prisma.RecipeGetPayload<{ include: typeof recipeInclude }>;

export function toRecipeData(r: RecipeRow): RecipeData {
  return {
    id: r.id,
    source: r.source,
    name: r.name,
    servings: r.servings,
    prepMinutes: r.prepMinutes,
    cookMinutes: r.cookMinutes,
    equipment: r.equipment,
    ingredients: r.ingredients.map((i) => ({
      item: i.item, amount: i.amount, grams: i.grams, kcal: i.kcal, protein: i.protein, carbs: i.carbs, fat: i.fat, edited: i.edited, sourceType: i.sourceType, fdcId: i.fdcId,
    })),
    steps: r.steps.map((s) => ({ title: s.title, text: s.text, minutes: s.minutes })),
    storage: r.storageFridgeDays !== null || r.storageFreezer || r.storageReheat
      ? { fridgeDays: r.storageFridgeDays ?? 0, freezer: r.storageFreezer ?? "", reheat: r.storageReheat ?? "" }
      : null,
    tips: r.tips,
    createdAt: r.createdAt.toISOString(),
  };
}

/** Recipes this user may read: their own plus the built-in examples. */
export const visibleRecipes = (userId: string) => ({ OR: [{ userId }, { userId: null }] });

export async function getRecipe(userId: string, id: string): Promise<RecipeData | null> {
  const r = await prisma.recipe.findFirst({ where: { id, ...visibleRecipes(userId) }, include: recipeInclude });
  return r ? toRecipeData(r) : null;
}

export interface AppData {
  today: string;
  timezone: string;
  weightUnit: "lb" | "kg";
  theme: "system" | "light" | "dark";
  adaptSnoozeUntil: string | null;
  targets: TargetSet;
  body: { heightCm: number; age: number; sex: Sex; activity: Activity; goal: Goal } | null;
  kitchen: KitchenProfileData;
  recipes: RecipeData[];
  meta: Record<string, RecipeMeta>;
  plan: PlanSlotData[];
  weekdayTypes: Partial<Record<Weekday, DayType>>;
  overrides: Record<string, DayType>;
  pantry: string[];
  log: LogEntryData[];
  weighIns: WeighInData[];
}

/** Days of log history loaded for screens (streaks, scorecard, charts). Older data stays in the database. */
export const LOG_WINDOW_DAYS = 400;

export const toLogEntry = (e: {
  id: string; date: Date; name: string; recipeId: string | null; servings: number | null; grams: number | null; slot: Slot | null;
  kcal: number; protein: number; carbs: number; fat: number; fromBatch: number | null; createdAt: Date;
}): LogEntryData => ({
  id: e.id, date: keyFromDbDate(e.date), name: e.name, recipeId: e.recipeId, servings: e.servings, grams: e.grams, slot: e.slot,
  kcal: e.kcal, p: e.protein, c: e.carbs, f: e.fat, fromBatch: e.fromBatch, createdAt: e.createdAt.toISOString(),
});

export async function loadAppData(user: { id: string; timezone: string; weightUnit: "lb" | "kg"; theme: "system" | "light" | "dark"; restDaysOn: boolean; adaptSnoozeUntil: Date | null }): Promise<AppData> {
  const today = dateKey(new Date(), user.timezone);
  const since = dbDateFromKey(addDays(today, -LOG_WINDOW_DAYS));
  const uid = user.id;
  const [targets, body, kitchen, recipes, meta, plan, wtypes, overrides, pantry, log, weighIns] = await Promise.all([
    prisma.targets.findMany({ where: { userId: uid } }),
    prisma.bodyProfile.findUnique({ where: { userId: uid } }),
    prisma.kitchenProfile.findUnique({ where: { userId: uid } }),
    prisma.recipe.findMany({ where: visibleRecipes(uid), include: recipeInclude, orderBy: { createdAt: "desc" } }),
    prisma.recipeUserMeta.findMany({ where: { userId: uid } }),
    prisma.planSlot.findMany({ where: { userId: uid } }),
    prisma.weekdayType.findMany({ where: { userId: uid } }),
    prisma.dayTypeOverride.findMany({ where: { userId: uid, date: { gte: since } } }),
    prisma.pantryItem.findMany({ where: { userId: uid, have: true } }),
    prisma.logEntry.findMany({ where: { userId: uid, date: { gte: since } }, orderBy: [{ date: "asc" }, { createdAt: "asc" }] }),
    prisma.weighIn.findMany({ where: { userId: uid, date: { gte: since } }, orderBy: { date: "asc" } }),
  ]);
  const t = (k: DayType): Macros | null => {
    const row = targets.find((x) => x.kind === k);
    return row ? { kcal: row.kcal, p: row.protein, c: row.carbs, f: row.fat } : null;
  };
  // Mine first (newest first), then examples; favorites are floated in the UI.
  const sorted = [...recipes.filter((r) => r.userId), ...recipes.filter((r) => !r.userId).sort((a, b) => EX_ORDER(a.id) - EX_ORDER(b.id))];
  return {
    today,
    timezone: user.timezone,
    weightUnit: user.weightUnit,
    theme: user.theme,
    adaptSnoozeUntil: user.adaptSnoozeUntil ? keyFromDbDate(user.adaptSnoozeUntil) : null,
    targets: { training: t("training") ?? DEFAULT_TARGETS, rest: t("rest"), restDaysOn: user.restDaysOn },
    body: body ? { heightCm: body.heightCm, age: body.age, sex: body.sex, activity: body.activity, goal: body.goal } : null,
    kitchen: kitchen ? { style: kitchen.style, allergies: kitchen.allergies, dislikes: kitchen.dislikes, equipment: kitchen.equipment } : { style: "", allergies: "", dislikes: "", equipment: [] },
    recipes: sorted.map(toRecipeData),
    meta: Object.fromEntries(
      meta.map((m) => [m.recipeId, { favorite: m.favorite, cookedWeightG: m.cookedWeightG, batchRemaining: m.batchRemaining, batchMade: m.batchMade, batchCookedOn: m.batchCookedOn ? keyFromDbDate(m.batchCookedOn) : null }]),
    ),
    plan: plan.map((p) => ({ weekday: p.weekday, slot: p.slot, recipeId: p.recipeId, servings: p.servings })),
    weekdayTypes: Object.fromEntries(wtypes.map((w) => [w.weekday, w.type])),
    overrides: Object.fromEntries(overrides.map((o) => [keyFromDbDate(o.date), o.type])),
    pantry: pantry.map((p) => p.key),
    log: log.map(toLogEntry),
    weighIns: weighIns.map((w) => ({ date: keyFromDbDate(w.date), weightLb: w.weightLb })),
  };
}

const EX_ORDER = (id: string) => ["ex-burrito", "ex-oats", "ex-chili"].indexOf(id);
