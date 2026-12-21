import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/server/supabase";

const OTP_TYPES = ["magiclink", "email", "signup", "invite", "recovery", "email_change"] as const;

/**
 * Magic-link landing. Handles both link styles Supabase can send:
 * ?code=… (default; must be opened in the browser that asked for the link) and
 * ?token_hash=…&type=… (works in any browser, if the email template uses it).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?error=${reason}`, url.origin));

  const supaErr = url.searchParams.get("error_code") ?? url.searchParams.get("error");
  if (supaErr) return fail(supaErr === "otp_expired" ? "expired" : "link");

  const sb = await supabaseServer();
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  if (tokenHash && type && (OTP_TYPES as readonly string[]).includes(type)) {
    const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
    return error ? fail("expired") : NextResponse.redirect(new URL("/today", url.origin));
  }

  const code = url.searchParams.get("code");
  if (code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/today", url.origin));
    return fail(/verifier/i.test(error.message) ? "browser" : "expired");
  }
  return fail("link");
}
