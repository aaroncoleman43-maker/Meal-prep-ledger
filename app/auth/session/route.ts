import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/server/supabase";

const body = z.object({ access_token: z.string().min(20).max(4000), refresh_token: z.string().min(1).max(500) });

/** Stores the session from a sign-in link as a cookie. Same-origin requests only. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const sb = await supabaseServer();
  const { error } = await sb.auth.setSession(parsed.data);
  if (error) return NextResponse.json({ error: "That sign-in link has expired." }, { status: 401 });
  const { data } = await sb.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "That sign-in link has expired." }, { status: 401 });
  return NextResponse.json({ ok: true });
}
