/**
 * Reads the old single-file app's saved data (five JSON docs: goals, recipes, plan, log, prefs)
 * and turns it into plain rows for the new database. Pure: no database, no React.
 * Tolerant on purpose: anything missing or malformed is skipped, never invented.
 */
import { DAYS, EQUIPMENT, SLOTS, type Activity, type DayType, type Goal, type Macros, type Sex, type Weekday, type Slot as MealSlot } from "./types";
import { isDateKey } from "./dates";
import { normIngredient } from "./nutrition";
import type { RecipeInput } from "./schemas";

export const LEGACY_MAX_CHARS = 900_000;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : 0);
const s = (v: unknown, max: number) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, max) : "");
const strArr = (v: unknown, max: number, count: number) => (Array.isArray(v) ? v.map((x) => s(x, max)).filter(Boolean).slice(0, count) : []);
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | null => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : null);
const macros = (o: Obj): Macros | null => {
  const m = { kcal: Math.round(n(o.kcal)), p: Math.round(n(o.p)), c: Math.round(n(o.c)), f: Math.round(n(o.f)) };
  return m.kcal >= 800 && m.kcal <= 20000 ? m : null;
};

export interface LegacyRecipe { legacyId: string; data: RecipeInput; createdAt: number }
export interface LegacyMeta { recipeKey: string; favorite: boolean; cookedWeightG: number | null; batch: { remaining: number; made: number; cookedOn: string } | null }
export interface LegacyLog { date: string; name: string; recipeKey: string | null; servings: number | null; grams: number | null; slot: MealSlot | null; kcal: number; protein: number; carbs: number; fat: number; fromBatch: number | null; at: number }
export interface LegacyData {
  training: Macros | null;
  rest: Macros | null;
  restDaysOn: boolean | null;
  adaptSnoozeUntil: string | null;
  weightUnit: "lb" | "kg" | null;
  body: { heightCm: number; age: number; sex: Sex; activity: Activity; goal: Goal } | null;
  weighIns: { date: string; weightLb: number }[];
  kitchen: { style: string; allergies: string; dislikes: string; equipment: string[] } | null;
  recipes: LegacyRecipe[];
  meta: LegacyMeta[];
  plan: { weekday: Weekday; slot: MealSlot; recipeKey: string; servings: number }[];
  weekdayTypes: { weekday: Weekday; type: DayType }[];
  pantry: string[];
  log: LegacyLog[];
  dayOverrides: { date: string; type: DayType }[];
}

/** A recipe reference in the old data: built-in examples keep their id ("ex-chili"), the rest point at an imported recipe. */
const recipeKey = (rid: unknown, known: Set<string>): string | null => {
  const id = s(rid, 80);
  if (!id) return null;
  if (id.startsWith("ex-")) return id;
  return known.has(id) ? id : null;
};

/** Accepts either { goals, recipes, plan, log, prefs } or the five docs under a "data" key. */
export function parseLegacy(raw: unknown): LegacyData | string {
  let root = raw;
  if (isObj(root) && isObj(root.data)) root = root.data;
  if (!isObj(root)) return "That isn't the old app's data. Paste the whole JSON, starting with { and ending with }.";
  const docs = ["goals", "recipes", "plan", "log", "prefs"];
  if (!docs.some((k) => isObj(root[k]))) return "No goals, recipes, plan, log or prefs found in that JSON.";

  const goals = isObj(root.goals) ? root.goals : {};
  const recipesDoc = isObj(root.recipes) ? root.recipes : {};
  const planDoc = isObj(root.plan) ? root.plan : {};
  const logDoc = isObj(root.log) ? root.log : {};
  const prefs = isObj(root.prefs) ? root.prefs : null;

  // Targets
  const training = isObj(root.goals) ? macros(goals) : null;
  const rest = isObj(goals.rest) ? macros(goals.rest) : null;
  const adapt = s(goals.adaptSnooze, 10);

  // Body profile + weigh-ins
  const b = isObj(goals.body) ? goals.body : null;
  const unit = b ? oneOf(b.unit, ["lb", "kg"] as const) ?? "lb" : null;
  let body: LegacyData["body"] = null;
  if (b) {
    const cm = unit === "kg" ? n(b.cm) : (n(b.ft) * 12 + n(b.in ?? b.inches)) * 2.54;
    const age = Math.round(n(b.age));
    const sex = oneOf(b.sex, ["male", "female"] as const);
    const activity = oneOf(b.activity, ["sed", "light", "mod", "high", "athlete"] as const);
    const goal = oneOf(b.goal, ["cut", "maint", "gain"] as const);
    if (cm >= 120 && cm <= 240 && age >= 18 && age <= 100 && sex && activity && goal) body = { heightCm: Math.round(cm * 10) / 10, age, sex, activity, goal };
  }
  const byDate = new Map<string, number>();
  for (const h of b && Array.isArray(b.history) ? b.history : []) {
    if (!isObj(h)) continue;
    const d = s(h.d, 10), lb = n(h.lb);
    if (isDateKey(d) && lb >= 70 && lb <= 700) byDate.set(d, Math.round(lb * 10) / 10);
  }
  const weighIns = [...byDate].sort(([a], [z]) => (a < z ? -1 : 1)).map(([date, weightLb]) => ({ date, weightLb }));

  // Kitchen
  const kitchen = prefs
    ? {
        style: s(prefs.style, 300),
        allergies: s(prefs.allergies, 300),
        dislikes: s(prefs.dislikes, 300),
        equipment: strArr(prefs.equipment, 40, 20).filter((e) => (EQUIPMENT as readonly string[]).includes(e)),
      }
    : null;

  // Recipes (examples are built in, so they are never imported as copies)
  const items = isObj(recipesDoc.items) ? recipesDoc.items : {};
  const recipes: LegacyRecipe[] = [];
  for (const [id, r] of Object.entries(items)) {
    if (!isObj(r) || id.startsWith("ex-")) continue;
    const ingredients = (Array.isArray(r.ingredients) ? r.ingredients : [])
      .filter(isObj)
      .map((i) => normIngredient({ item: s(i.item || i.name, 120), amount: s(i.amount, 40), grams: Math.max(0, n(i.grams)), kcal: Math.max(0, n(i.kcal)), protein: Math.max(0, n(i.protein)), carbs: Math.max(0, n(i.carbs)), fat: Math.max(0, n(i.fat)), edited: i.edited === true }))
      .filter((i) => i.item && i.item !== "Ingredient")
      .map((i) => ({ ...i, edited: !!i.edited, sourceType: i.sourceType ?? "estimate", fdcId: i.fdcId ?? null }))
      .slice(0, 60);
    if (!ingredients.length) continue;
    const steps = (Array.isArray(r.steps) ? r.steps : [])
      .map((x) => (typeof x === "string" ? { title: "", text: x.slice(0, 1200), minutes: 0 } : isObj(x) ? { title: s(x.title, 120), text: s(x.text, 1200), minutes: Math.max(0, Math.round(n(x.minutes))) } : null))
      .filter((x): x is { title: string; text: string; minutes: number } => !!x && !!(x.text || x.title))
      .slice(0, 30);
    const st = isObj(r.storage) ? r.storage : null;
    const source = oneOf(r.source, ["ai", "import", "copy", "manual"] as const) ?? "manual";
    recipes.push({
      legacyId: id,
      createdAt: n(r.createdAt),
      data: {
        source,
        name: s(r.name, 120) || "Untitled meal",
        servings: Math.max(1, Math.min(48, Math.round(n(r.servings)) || 1)),
        prepMinutes: Math.min(1440, Math.max(0, Math.round(n(r.prepMinutes)))),
        cookMinutes: Math.min(1440, Math.max(0, Math.round(n(r.cookMinutes)))),
        equipment: strArr(r.equipment, 80, 20),
        ingredients,
        steps,
        storage: st ? { fridgeDays: Math.min(60, Math.max(0, Math.round(n(st.fridgeDays)))), freezer: s(st.freezer, 200), reheat: s(st.reheat, 200) } : null,
        tips: strArr(r.tips, 300, 10),
      },
    });
  }
  const known = new Set(recipes.map((r) => r.legacyId));

  // Per-recipe extras: favorite, cooked weight, leftovers
  const meta: LegacyMeta[] = [];
  for (const [id, m] of Object.entries(isObj(recipesDoc.meta) ? recipesDoc.meta : {})) {
    const key = recipeKey(id, known);
    if (!key || !isObj(m)) continue;
    const cw = n(m.cookedWeight);
    const bt = isObj(m.batch) ? m.batch : null;
    const cookedOn = bt ? s(bt.cookedOn, 10) : "";
    const batch = bt && isDateKey(cookedOn) && n(bt.remaining) >= 0 ? { remaining: n(bt.remaining), made: n(bt.made) || n(bt.remaining), cookedOn } : null;
    if (m.fav === true || cw > 0 || batch) meta.push({ recipeKey: key, favorite: m.fav === true, cookedWeightG: cw > 0 ? Math.round(cw) : null, batch });
  }

  // Plan
  const plan: LegacyData["plan"] = [];
  const days = isObj(planDoc.days) ? planDoc.days : {};
  for (const d of DAYS) {
    const day = isObj(days[d]) ? days[d] : {};
    for (const slot of SLOTS) {
      const it = day[slot];
      if (!isObj(it)) continue;
      const key = recipeKey(it.rid, known);
      const servings = Math.round(n(it.servings) * 4) / 4;
      if (key && servings > 0 && servings <= 20) plan.push({ weekday: d, slot, recipeKey: key, servings });
    }
  }
  const weekdayTypes: LegacyData["weekdayTypes"] = [];
  const dt = isObj(planDoc.dayType) ? planDoc.dayType : {};
  for (const d of DAYS) {
    const t = oneOf(dt[d], ["training", "rest"] as const);
    if (t) weekdayTypes.push({ weekday: d, type: t });
  }
  const pantry = Object.entries(isObj(planDoc.pantry) ? planDoc.pantry : {})
    .filter(([, v]) => v === true)
    .map(([k]) => k.trim().toLowerCase().slice(0, 120))
    .filter(Boolean);

  // Log
  const log: LegacyLog[] = [];
  for (const [date, list] of Object.entries(isObj(logDoc.days) ? logDoc.days : {})) {
    if (!isDateKey(date) || !Array.isArray(list)) continue;
    for (const e of list) {
      if (!isObj(e)) continue;
      const name = s(e.name, 120);
      if (!name) continue;
      const fromBatch = n(e.fromBatch);
      log.push({
        date,
        name,
        recipeKey: recipeKey(e.rid, known),
        servings: n(e.servings) > 0 ? n(e.servings) : null,
        grams: n(e.grams) > 0 ? n(e.grams) : null,
        slot: oneOf(e.slot, SLOTS),
        kcal: Math.max(0, n(e.kcal)),
        protein: Math.max(0, n(e.p)),
        carbs: Math.max(0, n(e.c)),
        fat: Math.max(0, n(e.f)),
        fromBatch: fromBatch > 0 ? fromBatch : null,
        at: n(e.at),
      });
    }
  }
  const dayOverrides: LegacyData["dayOverrides"] = [];
  for (const [date, t] of Object.entries(isObj(logDoc.types) ? logDoc.types : {})) {
    const type = oneOf(t, ["training", "rest"] as const);
    if (isDateKey(date) && type) dayOverrides.push({ date, type });
  }

  return {
    training,
    rest,
    restDaysOn: isObj(root.goals) ? goals.restOn === true && !!rest : null,
    adaptSnoozeUntil: isDateKey(adapt) ? adapt : null,
    weightUnit: unit,
    body,
    weighIns,
    kitchen,
    recipes,
    meta,
    plan,
    weekdayTypes,
    pantry,
    log,
    dayOverrides,
  };
}

/** One-line summary shown before importing. */
export function legacySummary(d: LegacyData): string {
  const parts = [
    d.training ? "targets" : "",
    d.body ? "body stats" : "",
    d.weighIns.length ? `${d.weighIns.length} weigh-in${d.weighIns.length === 1 ? "" : "s"}` : "",
    d.kitchen ? "kitchen" : "",
    d.recipes.length ? `${d.recipes.length} recipe${d.recipes.length === 1 ? "" : "s"}` : "",
    d.plan.length ? `${d.plan.length} plan slot${d.plan.length === 1 ? "" : "s"}` : "",
    d.log.length ? `${d.log.length} logged item${d.log.length === 1 ? "" : "s"} on ${new Set(d.log.map((l) => l.date)).size} day${new Set(d.log.map((l) => l.date)).size === 1 ? "" : "s"}` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : "nothing usable";
}
