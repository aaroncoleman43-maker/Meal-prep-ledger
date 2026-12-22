"use client";
import { useEffect, useState } from "react";

/**
 * Sign-in link landing. Supabase puts the new session in the part of the address after "#",
 * which only the browser can read, so this page hands it to the server to store as a cookie.
 */
export default function ConfirmPage() {
  const [msg, setMsg] = useState("Signing you in…");
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const search = new URLSearchParams(window.location.search);
    // Remove the tokens from the address bar and history right away.
    window.history.replaceState(null, "", window.location.pathname);
    if (search.has("code") || search.has("token_hash")) {
      window.location.replace(`/auth/callback?${search.toString()}`);
      return;
    }
    const err = hash.get("error_code") ?? search.get("error_code");
    if (err) {
      window.location.replace(`/login?error=${err === "otp_expired" ? "expired" : "link"}`);
      return;
    }
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) {
      window.location.replace("/login?error=link");
      return;
    }
    fetch("/auth/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ access_token, refresh_token }) })
      .then((r) => window.location.replace(r.ok ? "/today" : "/login?error=expired"))
      .catch(() => setMsg("Couldn't reach the server. Check your connection, then open the link again."));
  }, []);
  return (
    <main>
      <div className="auth panel">
        <p className="status" role="status">{msg}</p>
      </div>
    </main>
  );
}
