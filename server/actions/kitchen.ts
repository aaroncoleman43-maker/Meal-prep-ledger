"use server";
import { z } from "zod";
import { EQUIPMENT } from "@/lib/types";
import { prisma } from "../db";
import { action } from "../action-util";

export const saveKitchenAction = action(
  z.object({ style: z.string().trim().max(300), allergies: z.string().trim().max(300), dislikes: z.string().trim().max(300), equipment: z.array(z.enum(EQUIPMENT)).max(EQUIPMENT.length) }),
  async (i, user) => {
    await prisma.kitchenProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...i }, update: i });
    return { ok: true, message: "Kitchen saved. Claude will use it from now on." };
  },
);
