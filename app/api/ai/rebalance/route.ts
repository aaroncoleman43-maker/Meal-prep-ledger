import { revalidatePath } from "next/cache";
import { normIngredient } from "@/lib/nutrition";
import { rebalancePrompt } from "@/lib/prompts";
import { aiRebalanceSchema, rebalanceRequestSchema } from "@/lib/schemas";
import type { IngredientData } from "@/lib/types";
import { aiRoute } from "@/server/ai-route";
import { askJson, AiError } from "@/server/anthropic";
import { getRecipe } from "@/server/data";
import { prisma } from "@/server/db";
import { kitchenFor } from "@/server/kitchen";
import { recipeCreateData } from "@/server/recipes";

export const maxDuration = 90;

/** Adjust amounts to hit per-serving goals. Examples are copied first. Returns the old rows for Undo. */
export const POST = aiRoute("rebalance", rebalanceRequestSchema, async ({ recipeId, protein, kcal }, userId, signal) => {
  const r = await getRecipe(userId, recipeId);
  if (!r) throw new AiError("refused", "That recipe isn't available anymore.");
  const out = await askJson("rebalance", rebalancePrompt(r, protein, kcal, await kitchenFor(userId)), aiRebalanceSchema, signal);
  const rows: IngredientData[] = out.ingredients.map((i: Parameters<typeof normIngredient>[0]) => normIngredient({ ...i, edited: true }));
  let targetId = r.id;
  let copied = false;
  if (r.source === "example") {
    const c = await prisma.recipe.create({
      data: recipeCreateData(userId, { ...r, source: "copy", name: `${r.name} (my version)`.slice(0, 120), ingredients: r.ingredients.map((i) => ({ ...i, edited: !!i.edited, sourceType: i.sourceType ?? "estimate", fdcId: i.fdcId ?? null })) }),
      select: { id: true },
    });
    targetId = c.id;
    copied = true;
  } else {
    const own = await prisma.recipe.findFirst({ where: { id: r.id, userId }, select: { id: true } });
    if (!own) throw new AiError("refused", "Only your own recipes can be changed. Save a copy first.");
  }
  await prisma.$transaction([
    prisma.ingredient.deleteMany({ where: { recipeId: targetId } }),
    prisma.ingredient.createMany({
      data: rows.map((i, position) => ({ recipeId: targetId, position, item: i.item, amount: i.amount, grams: i.grams, kcal: i.kcal, protein: i.protein, carbs: i.carbs, fat: i.fat, edited: true })),
    }),
    prisma.recipe.update({ where: { id: targetId }, data: { tips: out.note ? [out.note, ...r.tips].slice(0, 6) : r.tips } }),
  ]);
  revalidatePath("/", "layout");
  return { recipeId: targetId, copied, previous: r.ingredients, previousTips: r.tips, servings: r.servings };
});
