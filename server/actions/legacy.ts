"use server";
import { z } from "zod";
import { dbDateFromKey } from "@/lib/dates";
import { LEGACY_MAX_CHARS, legacySummary, parseLegacy, type LegacyData } from "@/lib/legacy-import";
import { prisma } from "../db";
import { action, UserError } from "../action-util";
import { recipeCreateData } from "../recipes";

const input = z.object({ json: z.string().min(2, "Paste the old app's JSON first.").max(LEGACY_MAX_CHARS, "That's too much text to import at once.") });

function read(json: string): LegacyData {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new UserError("That isn't valid JSON. Copy the whole export again, from the first { to the last }.");
  }
  const d = parseLegacy(raw);
  if (typeof d === "string") throw new UserError(d);
  return d;
}

/** Shows what an import would bring in, without saving anything. */
export const previewLegacyAction = action(input, async ({ json }) => ({ ok: true, message: `Found ${legacySummary(read(json))}.` }));

/**
 * Imports the old app's data. Targets, body stats, kitchen and the week plan replace what's here;
 * recipes, weigh-ins and logged days are added. Running it twice doesn't duplicate anything:
 * recipes with the same name are reused and days that already have entries are skipped.
 */
export const importLegacyAction = action(input, async ({ json }, user) => {
  const d = read(json);
  const uid = user.id;
  const counts = { recipes: 0, days: 0, skippedDays: 0 };

  await prisma.$transaction(
    async (tx) => {
      // Recipes: legacy id -> new id (built-in examples keep their own id)
      const idMap = new Map<string, string>();
      const existing = await tx.recipe.findMany({ where: { userId: uid }, select: { id: true, name: true } });
      const byName = new Map(existing.map((r) => [r.name.toLowerCase(), r.id]));
      for (const r of d.recipes.sort((a, b) => a.createdAt - b.createdAt)) {
        const hit = byName.get(r.data.name.toLowerCase());
        if (hit) { idMap.set(r.legacyId, hit); continue; }
        const made = await tx.recipe.create({
          data: { ...recipeCreateData(uid, r.data), ...(r.createdAt > 0 ? { createdAt: new Date(r.createdAt) } : {}) },
          select: { id: true },
        });
        idMap.set(r.legacyId, made.id);
        byName.set(r.data.name.toLowerCase(), made.id);
        counts.recipes++;
      }
      const rid = (key: string | null) => (key ? (key.startsWith("ex-") ? key : idMap.get(key) ?? null) : null);

      // Targets and settings
      if (d.training) {
        const t = { kcal: d.training.kcal, protein: d.training.p, carbs: d.training.c, fat: d.training.f };
        await tx.targets.upsert({ where: { userId_kind: { userId: uid, kind: "training" } }, create: { userId: uid, kind: "training", ...t }, update: t });
      }
      if (d.rest) {
        const t = { kcal: d.rest.kcal, protein: d.rest.p, carbs: d.rest.c, fat: d.rest.f };
        await tx.targets.upsert({ where: { userId_kind: { userId: uid, kind: "rest" } }, create: { userId: uid, kind: "rest", ...t }, update: t });
      }
      await tx.user.update({
        where: { id: uid },
        data: {
          ...(d.restDaysOn !== null ? { restDaysOn: d.restDaysOn } : {}),
          ...(d.weightUnit ? { weightUnit: d.weightUnit } : {}),
          ...(d.adaptSnoozeUntil ? { adaptSnoozeUntil: dbDateFromKey(d.adaptSnoozeUntil) } : {}),
        },
      });
      if (d.body) await tx.bodyProfile.upsert({ where: { userId: uid }, create: { userId: uid, ...d.body }, update: d.body });
      if (d.kitchen) await tx.kitchenProfile.upsert({ where: { userId: uid }, create: { userId: uid, ...d.kitchen }, update: d.kitchen });
      if (d.weighIns.length)
        await tx.weighIn.createMany({ data: d.weighIns.map((w) => ({ userId: uid, date: dbDateFromKey(w.date), weightLb: w.weightLb })), skipDuplicates: true });

      // Recipe extras
      for (const m of d.meta) {
        const recipeId = rid(m.recipeKey);
        if (!recipeId) continue;
        const data = {
          favorite: m.favorite,
          cookedWeightG: m.cookedWeightG,
          batchRemaining: m.batch?.remaining ?? null,
          batchMade: m.batch?.made ?? null,
          batchCookedOn: m.batch ? dbDateFromKey(m.batch.cookedOn) : null,
        };
        await tx.recipeUserMeta.upsert({ where: { userId_recipeId: { userId: uid, recipeId } }, create: { userId: uid, recipeId, ...data }, update: data });
      }

      // Week plan replaces the current one when the export has one
      const slots = d.plan.flatMap((p) => { const recipeId = rid(p.recipeKey); return recipeId ? [{ userId: uid, weekday: p.weekday, slot: p.slot, recipeId, servings: p.servings }] : []; });
      if (slots.length) {
        await tx.planSlot.deleteMany({ where: { userId: uid } });
        await tx.planSlot.createMany({ data: slots });
      }
      for (const w of d.weekdayTypes)
        await tx.weekdayType.upsert({ where: { userId_weekday: { userId: uid, weekday: w.weekday } }, create: { userId: uid, ...w }, update: { type: w.type } });
      if (d.pantry.length) await tx.pantryItem.createMany({ data: d.pantry.map((key) => ({ userId: uid, key, have: true })), skipDuplicates: true });

      // Log: add days that are empty here, keep the macros exactly as they were logged
      const dates = [...new Set(d.log.map((l) => l.date))];
      const taken = new Set(
        (await tx.logEntry.findMany({ where: { userId: uid, date: { in: dates.map(dbDateFromKey) } }, select: { date: true }, distinct: ["date"] })).map((x) => x.date.toISOString().slice(0, 10)),
      );
      const rows = d.log.filter((l) => !taken.has(l.date));
      counts.days = new Set(rows.map((l) => l.date)).size;
      counts.skippedDays = taken.size;
      if (rows.length)
        await tx.logEntry.createMany({
          data: rows.map((l) => ({
            userId: uid,
            date: dbDateFromKey(l.date),
            name: l.name,
            recipeId: rid(l.recipeKey),
            servings: l.servings,
            grams: l.grams,
            slot: l.slot,
            kcal: l.kcal,
            protein: l.protein,
            carbs: l.carbs,
            fat: l.fat,
            fromBatch: l.fromBatch,
            ...(l.at > 0 ? { createdAt: new Date(l.at) } : {}),
          })),
        });
      for (const o of d.dayOverrides)
        await tx.dayTypeOverride.upsert({ where: { userId_date: { userId: uid, date: dbDateFromKey(o.date) } }, create: { userId: uid, date: dbDateFromKey(o.date), type: o.type }, update: { type: o.type } });
    },
    { timeout: 60_000 },
  );

  const bits = [
    `${counts.recipes} new recipe${counts.recipes === 1 ? "" : "s"}`,
    `${counts.days} logged day${counts.days === 1 ? "" : "s"}`,
  ];
  const skipped = counts.skippedDays ? ` Skipped ${counts.skippedDays} day${counts.skippedDays === 1 ? "" : "s"} you'd already logged here.` : "";
  return { ok: true, message: `Imported ${bits.join(" and ")}, plus your settings.${skipped}` };
});
