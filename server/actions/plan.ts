"use server";
import { z } from "zod";
import { autofillWeek } from "@/lib/optimizer";
import { targetsForWeekday } from "@/lib/targets";
import { DAYS, SLOTS, type Weekday } from "@/lib/types";
import { DEFAULT_TARGETS } from "@/lib/targets";
import { prisma } from "../db";
import { action, UserError } from "../action-util";
import { recipeInclude, toRecipeData, visibleRecipes } from "../data";

const day = z.enum(DAYS);
const slot = z.enum(SLOTS);
const id = z.string().min(1).max(64);

async function assertVisible(userId: string, recipeId: string) {
  const r = await prisma.recipe.findFirst({ where: { id: recipeId, ...visibleRecipes(userId) }, select: { id: true } });
  if (!r) throw new UserError("That recipe isn't available anymore.");
}

export const setSlotAction = action(
  z.object({ weekday: day, slot, recipeId: id.nullable(), servings: z.coerce.number().min(0.25).max(10).catch(1) }),
  async ({ weekday, slot, recipeId, servings }, user) => {
    const key = { userId_weekday_slot: { userId: user.id, weekday, slot } };
    if (!recipeId) {
      await prisma.planSlot.deleteMany({ where: { userId: user.id, weekday, slot } });
      return { ok: true };
    }
    await assertVisible(user.id, recipeId);
    await prisma.planSlot.upsert({ where: key, create: { userId: user.id, weekday, slot, recipeId, servings }, update: { recipeId, servings } });
    return { ok: true };
  },
);

export const addToPlanAction = action(z.object({ weekday: day, slot, recipeId: id }), async ({ weekday, slot, recipeId }, user) => {
  await assertVisible(user.id, recipeId);
  await prisma.planSlot.upsert({
    where: { userId_weekday_slot: { userId: user.id, weekday, slot } },
    create: { userId: user.id, weekday, slot, recipeId, servings: 1 },
    update: { recipeId, servings: 1 },
  });
  return { ok: true, message: `Added to ${weekday} ${slot}` };
});

export const setWeekdayTypeAction = action(z.object({ weekday: day, type: z.enum(["training", "rest"]) }), async ({ weekday, type }, user) => {
  await prisma.weekdayType.upsert({ where: { userId_weekday: { userId: user.id, weekday } }, create: { userId: user.id, weekday, type }, update: { type } });
  return { ok: true };
});

export const setPantryAction = action(z.object({ key: z.string().trim().min(1).max(120), have: z.boolean() }), async ({ key, have }, user) => {
  if (have) await prisma.pantryItem.upsert({ where: { userId_key: { userId: user.id, key } }, create: { userId: user.id, key, have }, update: { have } });
  else await prisma.pantryItem.deleteMany({ where: { userId: user.id, key } });
  return { ok: true };
});

export const clearWeekAction = action(z.object({}), async (_i, user) => {
  await prisma.planSlot.deleteMany({ where: { userId: user.id } });
  return { ok: true, message: "Week cleared" };
});

export const autofillAction = action(
  z.object({ picks: z.array(z.object({ slot, a: id, b: id.nullable() })).max(4), days: z.array(day).max(7) }),
  async ({ picks, days }, user) => {
    if (!picks.length) return { ok: false, error: "Pick a recipe for at least one meal." };
    if (!days.length) return { ok: false, error: "Choose at least one day to fill." };
    const ids = [...new Set(picks.flatMap((p) => [p.a, p.b].filter((x): x is string => !!x)))];
    const rows = await prisma.recipe.findMany({ where: { id: { in: ids }, ...visibleRecipes(user.id) }, include: recipeInclude });
    const byId = new Map(rows.map((r) => [r.id, toRecipeData(r)]));
    const resolved = picks.flatMap((p) => {
      const a = byId.get(p.a);
      return a ? [{ slot: p.slot, a, b: p.b ? byId.get(p.b) ?? null : null }] : [];
    });
    if (!resolved.length) return { ok: false, error: "Pick a recipe for at least one meal." };
    const [targets, wtypes] = await Promise.all([prisma.targets.findMany({ where: { userId: user.id } }), prisma.weekdayType.findMany({ where: { userId: user.id } })]);
    const m = (k: "training" | "rest") => {
      const r = targets.find((t) => t.kind === k);
      return r ? { kcal: r.kcal, p: r.protein, c: r.carbs, f: r.fat } : null;
    };
    const T = { training: m("training") ?? DEFAULT_TARGETS, rest: m("rest"), restDaysOn: user.restDaysOn };
    const wt = Object.fromEntries(wtypes.map((w) => [w.weekday, w.type]));
    const ordered = DAYS.filter((d) => days.includes(d)) as Weekday[];
    const res = autofillWeek(resolved, ordered, (d) => targetsForWeekday(d, T, wt));
    await prisma.$transaction(
      res.slots.map((s) =>
        prisma.planSlot.upsert({
          where: { userId_weekday_slot: { userId: user.id, weekday: s.weekday, slot: s.slot } },
          create: { userId: user.id, ...s },
          update: { recipeId: s.recipeId, servings: s.servings },
        }),
      ),
    );
    const n = ordered.length;
    return {
      ok: true,
      message: `Filled ${n} day${n > 1 ? "s" : ""}. Days land within ${res.avgPct.toFixed(1)}% of calorie targets on average.${res.suggestMore ? " Add a snack or a higher-calorie recipe to get closer." : ""}`,
    };
  },
);
