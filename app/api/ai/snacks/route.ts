import { dateKey, dbDateFromKey } from "@/lib/dates";
import { snackPrompt } from "@/lib/prompts";
import { aiSnacksSchema, snacksRequestSchema } from "@/lib/schemas";
import { targetsFor, DEFAULT_TARGETS } from "@/lib/targets";
import { aiRoute } from "@/server/ai-route";
import { askJson, AiError } from "@/server/anthropic";
import { prisma } from "@/server/db";
import { keyFromDbDate } from "@/lib/dates";
import { kitchenFor } from "@/server/kitchen";

export const maxDuration = 45;

/** Three snacks that fit what's left today (fast model). */
export const POST = aiRoute("snacks", snacksRequestSchema, async (_i, userId, signal) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const today = dateKey(new Date(), user.timezone);
  const [targets, entries, wtypes, override] = await Promise.all([
    prisma.targets.findMany({ where: { userId } }),
    prisma.logEntry.findMany({ where: { userId, date: dbDateFromKey(today) } }),
    prisma.weekdayType.findMany({ where: { userId } }),
    prisma.dayTypeOverride.findMany({ where: { userId, date: dbDateFromKey(today) } }),
  ]);
  const m = (k: "training" | "rest") => {
    const r = targets.find((t) => t.kind === k);
    return r ? { kcal: r.kcal, p: r.protein, c: r.carbs, f: r.fat } : null;
  };
  const T = targetsFor(
    today,
    { training: m("training") ?? DEFAULT_TARGETS, rest: m("rest"), restDaysOn: user.restDaysOn },
    { overrides: Object.fromEntries(override.map((o) => [keyFromDbDate(o.date), o.type])), weekdayTypes: Object.fromEntries(wtypes.map((w) => [w.weekday, w.type])) },
  );
  const eaten = entries.reduce((a, e) => ({ kcal: a.kcal + e.kcal, p: a.p + e.protein, c: a.c + e.carbs, f: a.f + e.fat }), { kcal: 0, p: 0, c: 0, f: 0 });
  const rem = { kcal: T.kcal - eaten.kcal, p: T.p - eaten.p, c: T.c - eaten.c, f: T.f - eaten.f };
  if (rem.kcal < 80) throw new AiError("refused", "You don't have room for a snack today.");
  const snacks = await askJson("snacks", snackPrompt(rem, await kitchenFor(userId)), aiSnacksSchema, signal);
  return { snacks };
});
