import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "./auth";

export type ActionResult = { ok: true; message?: string; id?: string } | { ok: false; error: string };

export class UserError extends Error {}

type UserRow = Awaited<ReturnType<typeof requireUser>>;

/** Wraps a server action: signs in, validates input with zod, revalidates screens, turns errors into friendly text. */
export function action<S extends z.ZodType>(schema: S, fn: (input: z.infer<S>, user: UserRow) => Promise<ActionResult>) {
  return async (raw: z.input<S>): Promise<ActionResult> => {
    const user = await requireUser();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check what you entered and try again." };
    try {
      const res = await fn(parsed.data, user);
      if (res.ok) revalidatePath("/", "layout");
      return res;
    } catch (e) {
      if (e instanceof UserError) return { ok: false, error: e.message };
      console.error("action failed", e instanceof Error ? e.message : "unknown error");
      return { ok: false, error: "That change couldn't be saved. Check your connection and try again." };
    }
  };
}
