import { stepsPrompt } from "@/lib/prompts";
import { aiStepsSchema, idRequestSchema } from "@/lib/schemas";
import { aiRoute } from "@/server/ai-route";
import { askJson, AiError } from "@/server/anthropic";
import { getRecipe } from "@/server/data";
import { prisma } from "@/server/db";
import { kitchenFor } from "@/server/kitchen";
import { revalidatePath } from "next/cache";

export const maxDuration = 90;

/** "Write the steps" for a saved recipe that has none (imported recipes). Saves them. */
export const POST = aiRoute("steps", idRequestSchema, async ({ recipeId }, userId, signal) => {
  const owned = await prisma.recipe.findFirst({ where: { id: recipeId, userId }, select: { id: true } });
  const r = owned ? await getRecipe(userId, recipeId) : null;
  if (!r) throw new AiError("refused", "Only your own saved recipes can get new steps.");
  const out = await askJson("steps", stepsPrompt(r, await kitchenFor(userId)), aiStepsSchema, signal);
  await prisma.$transaction([
    prisma.step.deleteMany({ where: { recipeId } }),
    prisma.step.createMany({ data: out.steps.map((s: { title: string; text: string; minutes: number }, position: number) => ({ recipeId, position, ...s })) }),
    prisma.recipe.update({
      where: { id: recipeId },
      data: {
        prepMinutes: out.prepMinutes || r.prepMinutes,
        cookMinutes: out.cookMinutes || r.cookMinutes,
        equipment: out.equipment.length ? out.equipment : r.equipment,
        ...(out.storage ? { storageFridgeDays: out.storage.fridgeDays, storageFreezer: out.storage.freezer, storageReheat: out.storage.reheat } : {}),
        tips: out.tips.length ? out.tips : r.tips,
      },
    }),
  ]);
  revalidatePath("/", "layout");
  return { ok: true };
});
