"use server";
import { z } from "zod";
import { addDays, dateKey, dbDateFromKey, weekdayOf } from "@/lib/dates";
import { r1 } from "@/lib/format";
import { quickAddKcal } from "@/lib/nutrition";
import { restoreToBatch } from "@/lib/leftovers";
import { SLOTS } from "@/lib/types";
import { prisma } from "../db";
import { action, UserError } from "../action-util";
import { logRecipes, snapshot } from "../logging";

const slotEnum = z.enum(SLOTS);
const today = (tz: string) => dateKey(new Date(), tz);

export const logRecipeAction = action(
  z.object({ recipeId: z.string().min(1).max(64), servings: z.coerce.number().positive().max(50), grams: z.coerce.number().positive().max(20000).nullish(), slot: slotEnum.nullish() }),
  async (i, user) => {
    const [name] = await prisma.$transaction((tx) => logRecipes(tx, user.id, today(user.timezone), [i]));
    return { ok: true, message: `Logged ${name}` };
  },
);

export const logPlanAllAction = action(z.object({}), async (_i, user) => {
  const dk = today(user.timezone);
  const day = weekdayOf(dk);
  const [slots, done] = await Promise.all([
    prisma.planSlot.findMany({ where: { userId: user.id, weekday: day } }),
    prisma.logEntry.findMany({ where: { userId: user.id, date: dbDateFromKey(dk), slot: { not: null } }, select: { slot: true } }),
  ]);
  const logged = new Set(done.map((d) => d.slot));
  const items = SLOTS.flatMap((s) => slots.filter((p) => p.slot === s && !logged.has(s)).map((p) => ({ recipeId: p.recipeId, servings: p.servings, slot: s })));
  if (!items.length) return { ok: false, error: "Today's plan is already logged." };
  await prisma.$transaction((tx) => logRecipes(tx, user.id, dk, items));
  return { ok: true, message: `Logged ${items.length} planned meal${items.length > 1 ? "s" : ""}` };
});

export const copyYesterdayAction = action(z.object({}), async (_i, user) => {
  const dk = today(user.timezone);
  const y = await prisma.logEntry.findMany({ where: { userId: user.id, date: dbDateFromKey(addDays(dk, -1)) }, orderBy: { createdAt: "asc" } });
  if (!y.length) return { ok: false, error: "Nothing was logged yesterday." };
  await prisma.$transaction(async (tx) => {
    for (const e of y) {
      const stillThere = e.recipeId ? await tx.recipe.findFirst({ where: { id: e.recipeId, OR: [{ userId: user.id }, { userId: null }] }, select: { id: true } }) : null;
      if (stillThere && e.recipeId) {
        await logRecipes(tx, user.id, dk, [{ recipeId: e.recipeId, servings: e.servings ?? 1, grams: e.grams }]);
      } else {
        await tx.logEntry.create({ data: { userId: user.id, date: dbDateFromKey(dk), name: e.name, recipeId: null, servings: e.servings, grams: e.grams, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat } });
      }
    }
  });
  return { ok: true, message: `Copied ${y.length} item${y.length > 1 ? "s" : ""} from yesterday` };
});

export const unlogAction = action(z.object({ id: z.string().min(1).max(64) }), async ({ id }, user) => {
  await prisma.$transaction(async (tx) => {
    const e = await tx.logEntry.findFirst({ where: { id, userId: user.id } });
    if (!e) throw new UserError("That entry was already removed.");
    if (e.fromBatch && e.recipeId) {
      const m = await tx.recipeUserMeta.findUnique({ where: { userId_recipeId: { userId: user.id, recipeId: e.recipeId } } });
      if (m && m.batchRemaining !== null && m.batchCookedOn) {
        const b = restoreToBatch({ remaining: m.batchRemaining, made: m.batchMade ?? 0, cookedOn: "" }, e.fromBatch);
        await tx.recipeUserMeta.update({ where: { userId_recipeId: { userId: user.id, recipeId: e.recipeId } }, data: { batchRemaining: b!.remaining } });
      }
    }
    await tx.logEntry.delete({ where: { id: e.id } });
  });
  return { ok: true, message: "Removed" };
});

const macroNum = z.coerce.number().min(0).max(20000).catch(0);
export const quickAddAction = action(
  z.object({ name: z.string().trim().max(120), kcal: macroNum, p: macroNum, c: macroNum, f: macroNum }),
  async (i, user) => {
    if (!i.name || (!i.kcal && !i.p && !i.c && !i.f)) return { ok: false, error: "Add a name and at least one number." };
    await prisma.logEntry.create({
      data: { userId: user.id, date: dbDateFromKey(today(user.timezone)), name: i.name, kcal: quickAddKcal(i.kcal, i.p, i.c, i.f), protein: r1(i.p), carbs: r1(i.c), fat: r1(i.f) },
    });
    return { ok: true, message: `Logged ${i.name}` };
  },
);

/** Log an unsaved draft from the meal builder (no recipe row yet). */
export const logMacrosAction = action(
  z.object({ name: z.string().trim().min(1).max(120), servings: z.coerce.number().positive().max(50).nullish(), kcal: macroNum, p: macroNum, c: macroNum, f: macroNum }),
  async (i, user) => {
    await prisma.logEntry.create({ data: { userId: user.id, date: dbDateFromKey(today(user.timezone)), name: i.name, servings: i.servings ?? null, ...snapshot(i) } });
    return { ok: true, message: `Logged ${i.name}` };
  },
);

export const setDayTypeAction = action(z.object({ type: z.enum(["training", "rest"]) }), async ({ type }, user) => {
  const date = dbDateFromKey(today(user.timezone));
  await prisma.dayTypeOverride.upsert({ where: { userId_date: { userId: user.id, date } }, create: { userId: user.id, date, type }, update: { type } });
  return { ok: true, message: type === "rest" ? "Rest day" : "Training day" };
});

