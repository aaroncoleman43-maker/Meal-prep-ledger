"use server";
import { z } from "zod";
import { dateKey, dbDateFromKey } from "@/lib/dates";
import { r2 } from "@/lib/format";
import { normIngredient } from "@/lib/nutrition";
import { ingredientInput, recipeInput } from "@/lib/schemas";
import { prisma } from "../db";
import { action, UserError } from "../action-util";
import { getRecipe } from "../data";
import { recipeCreateData } from "../recipes";

const id = z.string().min(1).max(64);

async function ownRecipe(userId: string, recipeId: string) {
  const r = await prisma.recipe.findFirst({ where: { id: recipeId, userId }, select: { id: true, name: true } });
  if (!r) throw new UserError("Only your own recipes can be changed. Save a copy first.");
  return r;
}
async function visible(userId: string, recipeId: string) {
  const r = await getRecipe(userId, recipeId);
  if (!r) throw new UserError("That recipe isn't available anymore.");
  return r;
}
const metaKey = (userId: string, recipeId: string) => ({ userId_recipeId: { userId, recipeId } });

export const saveRecipeAction = action(recipeInput, async (r, user) => {
  if (!r.ingredients.some((i) => i.item.trim())) return { ok: false, error: "Add at least one ingredient." };
  const created = await prisma.recipe.create({ data: recipeCreateData(user.id, r), select: { id: true } });
  return { ok: true, message: `Saved ${r.name}`, id: created.id };
});

/** Save a copy named "… (my version)". Used to edit or rebalance an example. */
export const copyRecipeAction = action(z.object({ recipeId: id }), async ({ recipeId }, user) => {
  const r = await visible(user.id, recipeId);
  const created = await prisma.recipe.create({
    data: recipeCreateData(user.id, { ...r, source: "copy", name: `${r.name} (my version)`.slice(0, 120), ingredients: r.ingredients.map((i) => ({ ...i, edited: !!i.edited, sourceType: i.sourceType ?? "estimate", fdcId: i.fdcId ?? null })) }),
    select: { id: true },
  });
  const m = await prisma.recipeUserMeta.findUnique({ where: metaKey(user.id, recipeId) });
  if (m?.cookedWeightG) await prisma.recipeUserMeta.create({ data: { userId: user.id, recipeId: created.id, cookedWeightG: m.cookedWeightG } });
  return { ok: true, message: "Saved a copy you can edit", id: created.id };
});

export const updateIngredientsAction = action(
  z.object({ recipeId: id, servings: z.coerce.number().int().min(1).max(48), ingredients: z.array(ingredientInput).max(60), note: z.string().max(300).optional(), tips: z.array(z.string().max(300)).max(10).optional() }),
  async ({ recipeId, servings, ingredients, note, tips }, user) => {
    await ownRecipe(user.id, recipeId);
    const rows = ingredients.filter((i) => i.item.trim());
    if (!rows.length) return { ok: false, error: "Add at least one ingredient." };
    await prisma.$transaction(async (tx) => {
      await tx.ingredient.deleteMany({ where: { recipeId } });
      await tx.ingredient.createMany({
        data: rows.map((i, position) => {
          const n = normIngredient(i);
          return { recipeId, position, item: n.item, amount: n.amount, grams: n.grams, kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat, edited: i.edited, sourceType: i.sourceType, fdcId: i.fdcId };
        }),
      });
      const cur = await tx.recipe.findUniqueOrThrow({ where: { id: recipeId }, select: { tips: true } });
      await tx.recipe.update({ where: { id: recipeId }, data: { servings, ...(tips ? { tips } : note ? { tips: [note, ...cur.tips].slice(0, 6) } : {}) } });
    });
    return { ok: true, message: "Ingredients updated" };
  },
);

export const deleteRecipeAction = action(z.object({ recipeId: id }), async ({ recipeId }, user) => {
  await ownRecipe(user.id, recipeId);
  await prisma.recipe.delete({ where: { id: recipeId } });
  return { ok: true, message: "Recipe deleted" };
});

export const toggleFavoriteAction = action(z.object({ recipeId: id }), async ({ recipeId }, user) => {
  await visible(user.id, recipeId);
  const m = await prisma.recipeUserMeta.findUnique({ where: metaKey(user.id, recipeId) });
  const favorite = !m?.favorite;
  await prisma.recipeUserMeta.upsert({ where: metaKey(user.id, recipeId), create: { userId: user.id, recipeId, favorite }, update: { favorite } });
  return { ok: true, message: favorite ? "Added to favorites" : "Removed from favorites" };
});

export const batchCookedAction = action(z.object({ recipeId: id }), async ({ recipeId }, user) => {
  const r = await visible(user.id, recipeId);
  const d = { batchRemaining: r.servings, batchMade: r.servings, batchCookedOn: dbDateFromKey(dateKey(new Date(), user.timezone)) };
  await prisma.recipeUserMeta.upsert({ where: metaKey(user.id, recipeId), create: { userId: user.id, recipeId, ...d }, update: d });
  return { ok: true, message: `${r.servings} servings of ${r.name} in the fridge` };
});

export const batchClearAction = action(z.object({ recipeId: id }), async ({ recipeId }, user) => {
  await prisma.recipeUserMeta.updateMany({ where: { userId: user.id, recipeId }, data: { batchRemaining: null, batchMade: null, batchCookedOn: null } });
  return { ok: true, message: "Leftovers cleared" };
});

export const saveCookedWeightAction = action(z.object({ recipeId: id, grams: z.coerce.number().min(0).max(100000).catch(0) }), async ({ recipeId, grams }, user) => {
  await visible(user.id, recipeId);
  const v = grams > 0 ? Math.round(grams) : null;
  await prisma.recipeUserMeta.upsert({ where: metaKey(user.id, recipeId), create: { userId: user.id, recipeId, cookedWeightG: v }, update: { cookedWeightG: v } });
  return { ok: true, message: v ? "Cooked weight saved" : "Cooked weight cleared" };
});

/** Prep day "Done": every planned recipe's leftovers = servings needed this week. */
export const prepDoneAction = action(z.object({}), async (_i, user) => {
  const slots = await prisma.planSlot.findMany({ where: { userId: user.id } });
  const need = new Map<string, number>();
  for (const s of slots) need.set(s.recipeId, (need.get(s.recipeId) ?? 0) + s.servings);
  const cookedOn = dbDateFromKey(dateKey(new Date(), user.timezone));
  await prisma.$transaction(
    [...need.entries()].map(([recipeId, n]) => {
      const d = { batchRemaining: r2(n), batchMade: r2(n), batchCookedOn: cookedOn };
      return prisma.recipeUserMeta.upsert({ where: metaKey(user.id, recipeId), create: { userId: user.id, recipeId, ...d }, update: d });
    }),
  );
  return { ok: true, message: "Leftovers tracked for every recipe you prepped" };
});
