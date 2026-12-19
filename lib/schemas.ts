import { z } from "zod";
import { DAYS, SLOTS } from "./types";
import { IMPORT_MAX_CHARS } from "./prompts";

/* ---------- helpers: tolerant coercion for AI output ---------- */

const toNum = (v: unknown): number => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "string") {
    const n = Number(v.replace(/[^0-9.\-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
};
export const aiNum = z.unknown().optional().transform(toNum);
export const aiNonNeg = z.unknown().optional().transform((v) => Math.max(0, toNum(v)));
export const aiStr = (max: number) =>
  z.unknown().optional().transform((v) => (v === null || v === undefined ? "" : typeof v === "object" ? "" : String(v)).trim().slice(0, max));
const aiStrArr = (max = 300, count = 12) =>
  z.unknown().optional().transform((v) =>
    (Array.isArray(v) ? v : [])
      .map((x) => (typeof x === "string" || typeof x === "number" ? String(x).trim().slice(0, max) : ""))
      .filter(Boolean)
      .slice(0, count),
  );

const aiIngredientRow = z
  .object({ item: aiStr(120), name: aiStr(120), amount: aiStr(40), grams: aiNonNeg, kcal: aiNonNeg, protein: aiNonNeg, carbs: aiNonNeg, fat: aiNonNeg })
  .partial()
  .transform((i) => ({
    item: i.item || i.name || "",
    amount: i.amount ?? "",
    grams: i.grams ?? 0,
    kcal: i.kcal ?? 0,
    protein: i.protein ?? 0,
    carbs: i.carbs ?? 0,
    fat: i.fat ?? 0,
  }));

/** Ingredient list with empty rows dropped. */
const aiIngredients = z
  .array(z.unknown())
  .transform((rows) => rows.map((r) => aiIngredientRow.safeParse(r)).flatMap((p) => (p.success && p.data.item ? [p.data] : [])))
  .pipe(z.array(z.any()).min(1, "No ingredients came back."));

const aiStepRow = z.union([
  z.string().transform((s) => ({ title: "", text: s.trim().slice(0, 1200), minutes: 0 })),
  z.object({ title: aiStr(120).optional(), text: aiStr(1200).optional(), minutes: aiNonNeg.optional() }).transform((s) => ({
    title: s.title ?? "",
    text: s.text ?? "",
    minutes: Math.round(s.minutes ?? 0),
  })),
]);
const aiSteps = z
  .array(z.unknown())
  .transform((rows) => rows.map((r) => aiStepRow.safeParse(r)).flatMap((p) => (p.success && (p.data.text || p.data.title) ? [p.data] : [])).slice(0, 20));

const aiStorage = z
  .object({ fridgeDays: aiNonNeg.optional(), freezer: aiStr(200).optional(), reheat: aiStr(200).optional() })
  .transform((s) => ({ fridgeDays: Math.round(s.fridgeDays ?? 0), freezer: s.freezer ?? "", reheat: s.reheat ?? "" }))
  .nullable()
  .catch(null);

/* ---------- AI output schemas ---------- */

export const aiRecipeSchema = z.object({
  name: aiStr(120).transform((s) => s || "Untitled meal"),
  servings: aiNum.transform((n) => Math.max(1, Math.min(48, Math.round(n) || 1))),
  prepMinutes: aiNonNeg.transform(Math.round).optional().default(0),
  cookMinutes: aiNonNeg.transform(Math.round).optional().default(0),
  equipment: aiStrArr(80).optional().default([]),
  ingredients: aiIngredients,
  steps: aiSteps.optional().default([]),
  storage: aiStorage.optional().default(null),
  tips: aiStrArr(300, 6).optional().default([]),
});
export type AiRecipe = z.infer<typeof aiRecipeSchema>;

export const aiStepsSchema = z.object({
  prepMinutes: aiNonNeg.transform(Math.round).optional().default(0),
  cookMinutes: aiNonNeg.transform(Math.round).optional().default(0),
  equipment: aiStrArr(80).optional().default([]),
  steps: aiSteps.pipe(z.array(z.any()).min(1, "No steps came back.")),
  storage: aiStorage.optional().default(null),
  tips: aiStrArr(300, 6).optional().default([]),
});

const dayCoerce = z.unknown().optional().transform((v) => DAYS.find((d) => d.toLowerCase() === String(v ?? "").slice(0, 3).toLowerCase()) ?? null);
const slotCoerce = z.unknown().optional().transform((v) => SLOTS.find((s) => s.toLowerCase() === String(v ?? "").trim().toLowerCase()) ?? null);

export const aiImportSchema = z.object({
  recipes: z
    .array(z.unknown())
    .transform((rows) =>
      rows.flatMap((raw) => {
        const p = aiRecipeSchema.safeParse(raw);
        if (!p.success) return [];
        const key = typeof raw === "object" && raw && "key" in raw ? String((raw as { key: unknown }).key) : p.data.name;
        return [{ ...p.data, key, steps: [] as { title: string; text: string; minutes: number }[] }];
      }),
    )
    .pipe(z.array(z.any()).min(1, "No recipes came back.")),
  schedule: z
    .array(z.unknown())
    .optional()
    .default([])
    .transform((rows) =>
      rows.flatMap((raw) => {
        const p = z.object({ day: dayCoerce, slot: slotCoerce, recipe: aiStr(120), servings: aiNum }).safeParse(raw);
        return p.success && p.data.day && p.data.slot && p.data.recipe
          ? [{ day: p.data.day, slot: p.data.slot, recipe: p.data.recipe, servings: Math.max(0.25, p.data.servings || 1) }]
          : [];
      }),
    ),
});
export type AiImport = z.infer<typeof aiImportSchema>;

export const aiRebalanceSchema = z.object({ ingredients: aiIngredients, note: aiStr(300).optional().default("") });

export const aiTimelineSchema = z.object({
  totalMinutes: aiNonNeg.transform(Math.round).optional().default(0),
  tasks: z
    .array(z.unknown())
    .transform((rows) =>
      rows
        .flatMap((raw) => {
          const p = z
            .object({ start: aiNonNeg, minutes: aiNonNeg, recipe: aiStr(120), task: aiStr(400), kind: aiStr(10) })
            .partial()
            .safeParse(raw);
          return p.success && p.data.task
            ? [{ start: Math.round(p.data.start ?? 0), minutes: Math.round(p.data.minutes ?? 0), recipe: p.data.recipe || "All", task: p.data.task, kind: p.data.kind === "passive" ? ("passive" as const) : ("active" as const) }]
            : [];
        })
        .sort((a, b) => a.start - b.start),
    )
    .pipe(z.array(z.any()).min(1, "No tasks came back.")),
  tips: aiStrArr(300, 8).optional().default([]),
});
export type AiTimeline = z.infer<typeof aiTimelineSchema>;

const snackRow = z.object({ name: aiStr(120), portion: aiStr(120).optional(), kcal: aiNonNeg, protein: aiNonNeg, carbs: aiNonNeg, fat: aiNonNeg }).transform((s) => ({
  name: s.name || "Snack",
  portion: s.portion ?? "",
  kcal: s.kcal,
  protein: s.protein,
  carbs: s.carbs,
  fat: s.fat,
}));
export const aiSnacksSchema = z
  .union([z.array(z.unknown()), z.object({ snacks: z.array(z.unknown()) }).transform((o) => o.snacks)])
  .transform((rows) => rows.flatMap((r) => { const p = snackRow.safeParse(r); return p.success ? [p.data] : []; }).slice(0, 3))
  .pipe(z.array(z.any()).min(1, "No snacks came back."));
export type AiSnack = { name: string; portion: string; kcal: number; protein: number; carbs: number; fat: number };

/* ---------- API input schemas ---------- */

export const recipeRequestSchema = z.object({
  meal: z.string().trim().min(1, "Describe the meal you want to prep first.").max(600),
  servings: z.coerce.number().int().min(1).max(24),
  protein: z.coerce.number().min(0).max(150).optional().default(0),
  notes: z.string().trim().max(300).optional().default(""),
});
export const idRequestSchema = z.object({ recipeId: z.string().min(1).max(64) });
export const importRequestSchema = z.object({
  text: z.string().trim().min(1, "Paste your plan into the box first.").max(IMPORT_MAX_CHARS, `Plans can be up to ${IMPORT_MAX_CHARS.toLocaleString("en-US")} characters.`),
});
export const rebalanceRequestSchema = z
  .object({ recipeId: z.string().min(1).max(64), protein: z.coerce.number().min(0).max(300).default(0), kcal: z.coerce.number().min(0).max(5000).default(0) })
  .refine((v) => v.protein > 0 || v.kcal > 0, { message: "Enter a protein or calorie target per serving." });
export const timelineRequestSchema = z.object({});
export const snacksRequestSchema = z.object({});

/* ---------- action inputs ---------- */

export const macrosInput = z.object({
  kcal: z.coerce.number().min(0).max(20000),
  p: z.coerce.number().min(0).max(2000),
  c: z.coerce.number().min(0).max(3000),
  f: z.coerce.number().min(0).max(1000),
});

export const ingredientInput = z.object({
  item: z.string().trim().max(120),
  amount: z.string().trim().max(40).default(""),
  grams: z.coerce.number().min(0).max(100000),
  kcal: z.coerce.number().min(0).max(100000),
  protein: z.coerce.number().min(0).max(10000),
  carbs: z.coerce.number().min(0).max(10000),
  fat: z.coerce.number().min(0).max(10000),
  edited: z.boolean().default(false),
  sourceType: z.enum(["estimate", "usda", "label"]).default("estimate"),
  fdcId: z.string().max(40).nullable().default(null),
});

export const recipeInput = z.object({
  source: z.enum(["ai", "import", "copy", "manual"]),
  name: z.string().trim().min(1).max(120),
  servings: z.coerce.number().int().min(1).max(48),
  prepMinutes: z.coerce.number().int().min(0).max(1440).default(0),
  cookMinutes: z.coerce.number().int().min(0).max(1440).default(0),
  equipment: z.array(z.string().max(80)).max(20).default([]),
  ingredients: z.array(ingredientInput).max(60),
  steps: z.array(z.object({ title: z.string().max(120), text: z.string().max(1200), minutes: z.coerce.number().int().min(0).max(1440) })).max(30).default([]),
  storage: z.object({ fridgeDays: z.coerce.number().int().min(0).max(60), freezer: z.string().max(200), reheat: z.string().max(200) }).nullable().default(null),
  tips: z.array(z.string().max(300)).max(10).default([]),
});
export type RecipeInput = z.infer<typeof recipeInput>;
