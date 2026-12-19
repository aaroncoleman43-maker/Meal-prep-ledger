import { timelinePrompt } from "@/lib/prompts";
import { aiTimelineSchema, timelineRequestSchema } from "@/lib/schemas";
import { aiRoute } from "@/server/ai-route";
import { askJson, AiError } from "@/server/anthropic";
import { prisma } from "@/server/db";
import { recipeInclude, toRecipeData, visibleRecipes } from "@/server/data";
import { kitchenFor } from "@/server/kitchen";

export const maxDuration = 120;

/** Merge this week's planned recipes into one prep-day timeline. */
export const POST = aiRoute("timeline", timelineRequestSchema, async (_i, userId, signal) => {
  const slots = await prisma.planSlot.findMany({ where: { userId } });
  const need = new Map<string, number>();
  for (const s of slots) need.set(s.recipeId, (need.get(s.recipeId) ?? 0) + s.servings);
  if (!need.size) throw new AiError("refused", "Add meals to the plan first.");
  const rows = await prisma.recipe.findMany({ where: { id: { in: [...need.keys()] }, ...visibleRecipes(userId) }, include: recipeInclude });
  const batches = rows.map((row) => {
    const recipe = toRecipeData(row);
    const servings = need.get(row.id) ?? 0;
    return { recipe, servings, mult: servings / Math.max(1, recipe.servings) };
  });
  const out = await askJson("timeline", timelinePrompt(batches, await kitchenFor(userId)), aiTimelineSchema, signal);
  const end = Math.max(...out.tasks.map((t: { start: number; minutes: number }) => t.start + t.minutes));
  return { totalMinutes: out.totalMinutes || end, tasks: out.tasks, tips: out.tips };
});
