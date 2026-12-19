import "server-only";
import { dbDateFromKey, keyFromDbDate } from "@/lib/dates";
import { r0, r1, r2 } from "@/lib/format";
import { takeFromBatch } from "@/lib/leftovers";
import { macrosFor, perServing } from "@/lib/nutrition";
import type { Slot } from "@/lib/types";
import type { Prisma } from "@/lib/generated/prisma/client";
import { recipeInclude, toRecipeData, visibleRecipes } from "./data";
import { UserError } from "./action-util";

export interface LogItem {
  recipeId: string;
  servings: number;
  grams?: number | null;
  slot?: Slot | null;
}

/** Create log entries for recipes: snapshot macros, take servings from leftovers. Runs inside a transaction. */
export async function logRecipes(tx: Prisma.TransactionClient, userId: string, date: string, items: LogItem[]) {
  const created: string[] = [];
  for (const it of items) {
    const row = await tx.recipe.findFirst({ where: { id: it.recipeId, ...visibleRecipes(userId) }, include: recipeInclude });
    if (!row) throw new UserError("That recipe isn't available anymore.");
    const r = toRecipeData(row);
    const k = Math.max(0.05, it.servings) || 1;
    const meta = await tx.recipeUserMeta.findUnique({ where: { userId_recipeId: { userId, recipeId: r.id } } });
    let fromBatch = 0;
    if (meta && meta.batchRemaining !== null && meta.batchCookedOn) {
      const res = takeFromBatch({ remaining: meta.batchRemaining, made: meta.batchMade ?? r.servings, cookedOn: keyFromDbDate(meta.batchCookedOn) }, k);
      fromBatch = res.fromBatch;
      if (fromBatch) await tx.recipeUserMeta.update({ where: { userId_recipeId: { userId, recipeId: r.id } }, data: { batchRemaining: res.batch!.remaining } });
    }
    const m = macrosFor(perServing(r), k);
    await tx.logEntry.create({
      data: {
        userId, date: dbDateFromKey(date), name: r.name, recipeId: r.id, servings: r2(k), grams: it.grams ? r0(it.grams) : null, slot: it.slot ?? null,
        kcal: m.kcal, protein: m.p, carbs: m.c, fat: m.f, fromBatch: fromBatch || null,
      },
    });
    created.push(r.name);
  }
  return created;
}

export const snapshot = (m: { kcal: number; p: number; c: number; f: number }) => ({ kcal: r0(m.kcal), protein: r1(m.p), carbs: r1(m.c), fat: r1(m.f) });
