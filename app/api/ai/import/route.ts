import { revalidatePath } from "next/cache";
import { importPrompt } from "@/lib/prompts";
import { aiImportSchema, importRequestSchema } from "@/lib/schemas";
import { aiRoute } from "@/server/ai-route";
import { askJson } from "@/server/anthropic";
import { prisma } from "@/server/db";
import { kitchenFor } from "@/server/kitchen";
import { recipeCreateData } from "@/server/recipes";

export const maxDuration = 180;

/** Import a pasted plan: save each meal as an "Imported" recipe and schedule it. */
export const POST = aiRoute("import", importRequestSchema, async ({ text }, userId, signal) => {
  const out = await askJson("import", importPrompt(text, await kitchenFor(userId)), aiImportSchema, signal);
  const keyMap = new Map<string, string>();
  let placed = 0;
  await prisma.$transaction(async (tx) => {
    for (const r of out.recipes) {
      const created = await tx.recipe.create({
        data: recipeCreateData(userId, { ...r, source: "import", steps: [], ingredients: r.ingredients.map((i: { item: string; amount: string; grams: number; kcal: number; protein: number; carbs: number; fat: number }) => ({ ...i, edited: false, sourceType: "estimate" as const, fdcId: null })) }),
        select: { id: true },
      });
      keyMap.set(String(r.key), created.id);
      keyMap.set(r.name, created.id);
    }
    for (const s of out.schedule) {
      const recipeId = keyMap.get(s.recipe);
      if (!recipeId) continue;
      await tx.planSlot.upsert({
        where: { userId_weekday_slot: { userId, weekday: s.day, slot: s.slot } },
        create: { userId, weekday: s.day, slot: s.slot, recipeId, servings: s.servings },
        update: { recipeId, servings: s.servings },
      });
      placed++;
    }
  });
  revalidatePath("/", "layout");
  return { recipes: new Set(keyMap.values()).size, placed };
});
