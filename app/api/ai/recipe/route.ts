import { normIngredient } from "@/lib/nutrition";
import { recipePrompt } from "@/lib/prompts";
import { aiRecipeSchema, recipeRequestSchema } from "@/lib/schemas";
import type { RecipeData } from "@/lib/types";
import { aiRoute } from "@/server/ai-route";
import { askJson } from "@/server/anthropic";
import { kitchenFor } from "@/server/kitchen";

export const maxDuration = 120;

/** Meal builder: returns an unsaved draft. Per-serving numbers are computed in the UI from batch rows. */
export const POST = aiRoute("recipe", recipeRequestSchema, async (i, userId, signal) => {
  const out = await askJson("recipe", recipePrompt(i.meal, i.servings, i.notes, i.protein, await kitchenFor(userId)), aiRecipeSchema, signal);
  const draft: RecipeData = {
    id: "draft",
    source: "ai",
    name: out.name,
    servings: out.servings,
    prepMinutes: out.prepMinutes,
    cookMinutes: out.cookMinutes,
    equipment: out.equipment,
    ingredients: out.ingredients.map((x: Parameters<typeof normIngredient>[0]) => normIngredient(x)),
    steps: out.steps,
    storage: out.storage,
    tips: out.tips,
  };
  return { recipe: draft };
});
