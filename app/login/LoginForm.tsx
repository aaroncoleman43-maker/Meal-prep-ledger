"use client";
import { useActionState } from "react";
import { sendMagicLink } from "@/server/actions/auth";

export function LoginForm({ dev }: { dev: boolean }) {
  const [state, act, pending] = useActionState(sendMagicLink, null);
  if (state?.sent)
    return (
      <p className="status" role="status">Check your email for a sign-in link. It works once and expires in an hour.</p>
    );
  return (
    <form action={act} className="stack">
      <div>
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
      </div>
      <div className="row">
        <button className="btn primary" type="submit" disabled={pending}>{dev ? "Sign in (dev)" : "Email me a sign-in link"}</button>
      </div>
      <p className={`status${state?.error ? " err" : ""}`} role="status">{state?.error ?? ""}</p>
      {dev && <p className="note">Dev sign-in is on: any email signs in right away. This never runs on Vercel.</p>}
    </form>
  );
}
