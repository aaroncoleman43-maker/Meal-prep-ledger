import "server-only";
import { prisma } from "./db";

/** Records one AI call and says whether the user is under the hourly limit. */
export async function takeAiCall(userId: string, route: string): Promise<boolean> {
  const limit = Number(process.env.AI_CALLS_PER_HOUR || 30);
  const since = new Date(Date.now() - 3600_000);
  const used = await prisma.aiCall.count({ where: { userId, createdAt: { gte: since } } });
  if (used >= limit) return false;
  await prisma.aiCall.create({ data: { userId, route } });
  // Old rows are only useful for the last hour.
  if (Math.random() < 0.05) await prisma.aiCall.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 3600_000) } } });
  return true;
}
