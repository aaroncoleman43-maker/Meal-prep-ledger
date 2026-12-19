"use server";
import { z } from "zod";
import { addDays, dateKey, dbDateFromKey } from "@/lib/dates";
import { fmt, kgToLb, r1, showWeight } from "@/lib/format";
import { ADAPT_APPLY_SNOOZE_DAYS, ADAPT_NOT_NOW_DAYS, shiftTargets } from "@/lib/adaptive";
import { bodyError, calcTargets, heightCm } from "@/lib/targets";
import { macrosInput } from "@/lib/schemas";
import { prisma } from "../db";
import { action } from "../action-util";

const today = (tz: string) => dateKey(new Date(), tz);

async function saveWeighIn(userId: string, tz: string, lb: number) {
  const date = dbDateFromKey(today(tz));
  await prisma.weighIn.upsert({ where: { userId_date: { userId, date } }, create: { userId, date, weightLb: r1(lb) }, update: { weightLb: r1(lb) } });
}

export const weighInAction = action(z.object({ weight: z.coerce.number() }), async ({ weight }, user) => {
  const lb = user.weightUnit === "kg" ? kgToLb(weight) : weight;
  if (!(lb >= 70 && lb <= 700)) return { ok: false, error: "Enter a realistic body weight." };
  await saveWeighIn(user.id, user.timezone, lb);
  return { ok: true, message: `Weigh-in saved: ${showWeight(lb, user.weightUnit)}` };
});

const bodySchema = z.object({
  unit: z.enum(["lb", "kg"]),
  weight: z.coerce.number().catch(0),
  ft: z.coerce.number().catch(0),
  inches: z.coerce.number().catch(0),
  cm: z.coerce.number().catch(0),
  age: z.coerce.number().int().catch(0),
  sex: z.enum(["male", "female"]),
  activity: z.enum(["sed", "light", "mod", "high", "athlete"]),
  goal: z.enum(["cut", "maint", "gain"]),
});

/** "Use these targets": saves training targets, body profile and today's weigh-in. Rest targets are left alone. */
export const applyCalcAction = action(bodySchema, async (b, user) => {
  const err = bodyError(b);
  if (err) return { ok: false, error: err };
  const t = calcTargets(b);
  const data = { kcal: t.kcal, protein: t.p, carbs: t.c, fat: t.f };
  const prof = { heightCm: heightCm(b), age: b.age, sex: b.sex, activity: b.activity, goal: b.goal };
  await prisma.$transaction([
    prisma.targets.upsert({ where: { userId_kind: { userId: user.id, kind: "training" } }, create: { userId: user.id, kind: "training", ...data }, update: data }),
    prisma.bodyProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...prof }, update: prof }),
    prisma.user.update({ where: { id: user.id }, data: { weightUnit: b.unit } }),
  ]);
  await saveWeighIn(user.id, user.timezone, t.lb);
  return { ok: true, message: `Targets set: ${fmt(t.kcal)} kcal · ${t.p}P · ${t.c}C · ${t.f}F` };
});

export const saveTargetsAction = action(
  z.object({ training: macrosInput, restOn: z.boolean(), rest: macrosInput.nullable() }),
  async ({ training, restOn, rest }, user) => {
    if (training.kcal < 800) return { ok: false, error: "Set a calorie target of at least 800." };
    if (restOn && (!rest || rest.kcal < 800)) return { ok: false, error: "Set rest-day calories, or tap Suggest." };
    const row = (m: typeof training) => ({ kcal: Math.round(m.kcal), protein: Math.round(m.p), carbs: Math.round(m.c), fat: Math.round(m.f) });
    const ops = [
      prisma.targets.upsert({ where: { userId_kind: { userId: user.id, kind: "training" } }, create: { userId: user.id, kind: "training", ...row(training) }, update: row(training) }),
      prisma.user.update({ where: { id: user.id }, data: { restDaysOn: restOn } }),
    ];
    // Merge, don't replace: turning rest days off keeps the saved rest targets (lesson 5).
    if (restOn && rest) ops.push(prisma.targets.upsert({ where: { userId_kind: { userId: user.id, kind: "rest" } }, create: { userId: user.id, kind: "rest", ...row(rest) }, update: row(rest) }));
    await prisma.$transaction(ops);
    return { ok: true, message: "Targets saved" };
  },
);

export const adaptApplyAction = action(z.object({ adj: z.coerce.number().int().min(-300).max(300) }), async ({ adj }, user) => {
  const rows = await prisma.targets.findMany({ where: { userId: user.id } });
  if (!rows.length) return { ok: false, error: "Save your targets first." };
  await prisma.$transaction([
    ...rows.map((r) => {
      const s = shiftTargets({ kcal: r.kcal, p: r.protein, c: r.carbs, f: r.fat }, adj);
      return prisma.targets.update({ where: { userId_kind: { userId: user.id, kind: r.kind } }, data: { kcal: s.kcal, protein: s.p, carbs: s.c, fat: s.f } });
    }),
    prisma.user.update({ where: { id: user.id }, data: { adaptSnoozeUntil: dbDateFromKey(addDays(today(user.timezone), ADAPT_APPLY_SNOOZE_DAYS)) } }),
  ]);
  return { ok: true, message: `Targets ${adj > 0 ? "raised" : "lowered"} by ${Math.abs(adj)} kcal. Next check in two weeks.` };
});

export const adaptSnoozeAction = action(z.object({}), async (_i, user) => {
  await prisma.user.update({ where: { id: user.id }, data: { adaptSnoozeUntil: dbDateFromKey(addDays(today(user.timezone), ADAPT_NOT_NOW_DAYS)) } });
  return { ok: true, message: "We'll check again next week." };
});

const validTz = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

export const saveSettingsAction = action(
  z.object({ timezone: z.string().max(64).refine(validTz, "Pick a time zone from the list."), weightUnit: z.enum(["lb", "kg"]), theme: z.enum(["system", "light", "dark"]) }),
  async (i, user) => {
    await prisma.user.update({ where: { id: user.id }, data: i });
    return { ok: true, message: "Settings saved" };
  },
);

export const setThemeAction = action(z.object({ theme: z.enum(["system", "light", "dark"]) }), async ({ theme }, user) => {
  await prisma.user.update({ where: { id: user.id }, data: { theme } });
  return { ok: true };
});
