import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Keeps the Supabase session cookie fresh on every request, and sends sign-in codes that
 * landed on the wrong page (Supabase falls back to the Site URL) to /auth/callback.
 * Does nothing in dev sign-in mode.
 */
export async function proxy(req: NextRequest) {
  if (process.env.AUTH_MODE === "dev" || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return NextResponse.next({ request: req });

  const url = req.nextUrl;
  if (url.pathname !== "/auth/callback" && (url.searchParams.has("code") || url.searchParams.has("token_hash") || url.searchParams.has("error_description"))) {
    const to = url.clone();
    to.pathname = "/auth/callback";
    return NextResponse.redirect(to);
  }

  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        // Pages rendered in this same request must see the refreshed session, and the browser must store it.
        for (const { name, value } of list) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
      },
    },
  });
  await sb.auth.getUser();
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|icons|manifest.webmanifest|sw.js|offline|favicon.ico).*)"] };
