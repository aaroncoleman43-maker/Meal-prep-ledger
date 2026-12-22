"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { DEV_COOKIE, devAuthEnabled, devCookieValue } from "../auth";
import { supabaseConfigured, supabaseServer } from "../supabase";

const email = z.string().trim().toLowerCase().email("Enter your email address.").max(200);

export async function sendMagicLink(_prev: { sent?: boolean; error?: string } | null, form: FormData): Promise<{ sent?: boolean; error?: string }> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  if (devAuthEnabled()) {
    (await cookies()).set(DEV_COOKIE, devCookieValue(parsed.data), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    redirect("/today");
  }
  if (!supabaseConfigured()) return { error: "Sign-in isn't set up on this server yet. Add the Supabase keys to the environment." };
  // Implicit flow (not PKCE): the email link then works in any browser, such as a phone's mail app,
  // not only the one that asked for it. /auth/confirm picks the session up from the link.
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const site = await siteUrl();
  const { error } = await sb.auth.signInWithOtp({ email: parsed.data, options: { emailRedirectTo: `${site}/auth/confirm`, shouldCreateUser: true } });
  if (error) return { error: error.status === 429 ? "Too many sign-in emails. Wait a minute, then try again." : "We couldn't send the email. Check the address and try again." };
  return { sent: true };
}

export async function signOut() {
  (await cookies()).delete(DEV_COOKIE);
  if (supabaseConfigured()) await (await supabaseServer()).auth.signOut();
  redirect("/login");
}

/** Where sign-in links point: NEXT_PUBLIC_SITE_URL, else Vercel's production address, else this request's own address. */
async function siteUrl(): Promise<string> {
  const set = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (set) return set.replace(/\/+$/, "");
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (prod) return `https://${prod}`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
