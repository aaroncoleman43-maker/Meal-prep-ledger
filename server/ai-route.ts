import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { userIdOrNull } from "./auth";
import { AI_ERROR_COPY, AiError, type AiRoute } from "./anthropic";
import { takeAiCall } from "./rate-limit";

const MAX_BODY = 20_000;

/** Shared shell for /api/ai/* routes: auth, size limit, input validation, rate limit, error copy. Never logs bodies. */
export function aiRoute<S extends z.ZodType>(route: AiRoute, schema: S, run: (input: z.output<S>, userId: string, signal: AbortSignal) => Promise<unknown>) {
  return async (req: Request) => {
    const userId = await userIdOrNull();
    if (!userId) return NextResponse.json({ error: "Sign in again, then retry." }, { status: 401 });
    const text = await req.text();
    if (text.length > MAX_BODY) return NextResponse.json({ error: AI_ERROR_COPY.too_large }, { status: 413 });
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      return NextResponse.json({ error: "That request didn't look right. Reload and try again." }, { status: 400 });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check what you entered." }, { status: 400 });
    if (!(await takeAiCall(userId, route))) return NextResponse.json({ error: "You've used Claude a lot this hour. Wait a bit, then try again." }, { status: 429 });
    try {
      return NextResponse.json(await run(parsed.data, userId, req.signal));
    } catch (e) {
      if (e instanceof AiError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.code === "cancelled" ? 499 : e.code === "rate_limited" ? 429 : 502 });
      console.error("ai route failed", route, e instanceof Error ? e.name : "unknown");
      return NextResponse.json({ error: AI_ERROR_COPY.unavailable }, { status: 500 });
    }
  };
}
