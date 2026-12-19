import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "./db";
import { supabaseServer } from "./supabase";

export const DEV_COOKIE = "pl_dev_session";

/** Dev sign-in is for local development and tests only. It never runs on Vercel. */
export const devAuthEnabled = () => process.env.AUTH_MODE === "dev" && !process.env.VERCEL && !!process.env.DEV_AUTH_SECRET;

const sign = (email: string) => createHmac("sha256", process.env.DEV_AUTH_SECRET ?? "").update(email).digest("base64url");
export const devCookieValue = (email: string) => `${Buffer.from(email).toString("base64url")}.${sign(email)}`;
export const devUserId = (email: string) => "dev_" + createHash("sha256").update(email).digest("hex").slice(0, 24);

function readDevCookie(v: string | undefined): string | null {
  if (!v) return null;
  const [b64, sig] = v.split(".");
  if (!b64 || !sig) return null;
  const email = Buffer.from(b64, "base64url").toString();
  const want = Buffer.from(sign(email));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? email : null;
}

export interface SessionUser {
  id: string;
  email: string;
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (devAuthEnabled()) {
    const email = readDevCookie((await cookies()).get(DEV_COOKIE)?.value);
    return email ? { id: devUserId(email), email } : null;
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  return data.user?.email ? { id: data.user.id, email: data.user.email } : null;
});

/** The signed-in user's row, created on first visit. Redirects to /login when signed out. */
export const requireUser = cache(async () => {
  const s = await getSessionUser();
  if (!s) redirect("/login");
  return prisma.user.upsert({ where: { id: s.id }, create: { id: s.id, email: s.email }, update: {} });
});

/** For route handlers: the user id, or null (respond 401). */
export async function userIdOrNull(): Promise<string | null> {
  const s = await getSessionUser();
  if (!s) return null;
  await prisma.user.upsert({ where: { id: s.id }, create: { id: s.id, email: s.email }, update: {} });
  return s.id;
}
