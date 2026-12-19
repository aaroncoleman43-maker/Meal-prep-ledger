import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { RecipeInput } from "@/lib/schemas";
import { normIngredient } from "@/lib/nutrition";

/** Prisma create data for a recipe with its ingredient and step rows. */
export function recipeCreateData(userId: string, r: RecipeInput): Prisma.RecipeCreateInput {
  return {
    user: { connect: { id: userId } },
    source: r.source,
    name: r.name,
    servings: r.servings,
    prepMinutes: r.prepMinutes,
    cookMinutes: r.cookMinutes,
    equipment: r.equipment,
    storageFridgeDays: r.storage?.fridgeDays ?? null,
    storageFreezer: r.storage?.freezer ?? null,
    storageReheat: r.storage?.reheat ?? null,
    tips: r.tips,
    ingredients: {
      create: r.ingredients
        .filter((i) => i.item.trim())
        .map((i, position) => {
          const n = normIngredient(i);
          return { position, item: n.item, amount: n.amount, grams: n.grams, kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat, edited: i.edited, sourceType: i.sourceType, fdcId: i.fdcId };
        }),
    },
    steps: { create: r.steps.map((s, position) => ({ position, title: s.title, text: s.text, minutes: s.minutes })) },
  };
}
