import "server-only";
import type { KitchenProfileData } from "@/lib/prompts";
import { prisma } from "./db";

export async function kitchenFor(userId: string): Promise<KitchenProfileData | null> {
  const k = await prisma.kitchenProfile.findUnique({ where: { userId } });
  return k ? { style: k.style, allergies: k.allergies, dislikes: k.dislikes, equipment: k.equipment } : null;
}
