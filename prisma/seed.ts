/** Seeds the built-in example recipes (userId = null). Safe to run again. */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { EXAMPLES } from "../lib/examples";

export async function seedExamples(prisma: PrismaClient) {
  for (const r of EXAMPLES) {
    const data = {
      source: "example" as const,
      name: r.name,
      servings: r.servings,
      prepMinutes: r.prepMinutes,
      cookMinutes: r.cookMinutes,
      equipment: r.equipment,
      storageFridgeDays: r.storage?.fridgeDays ?? null,
      storageFreezer: r.storage?.freezer ?? null,
      storageReheat: r.storage?.reheat ?? null,
      tips: r.tips,
    };
    await prisma.$transaction([
      prisma.recipe.upsert({ where: { id: r.id }, create: { id: r.id, userId: null, ...data }, update: data }),
      prisma.ingredient.deleteMany({ where: { recipeId: r.id } }),
      prisma.step.deleteMany({ where: { recipeId: r.id } }),
      prisma.ingredient.createMany({
        data: r.ingredients.map((i, position) => ({ recipeId: r.id, position, item: i.item, amount: i.amount, grams: i.grams, kcal: i.kcal, protein: i.protein, carbs: i.carbs, fat: i.fat })),
      }),
      prisma.step.createMany({ data: r.steps.map((s, position) => ({ recipeId: r.id, position, title: s.title, text: s.text, minutes: s.minutes })) }),
    ]);
  }
}

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  await seedExamples(prisma);
  console.log(`Seeded ${EXAMPLES.length} example recipes.`);
  await prisma.$disconnect();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
