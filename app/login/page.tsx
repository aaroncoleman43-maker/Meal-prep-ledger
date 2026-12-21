import { redirect } from "next/navigation";
import { devAuthEnabled, getSessionUser } from "@/server/auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in · Prep Ledger" };

const ERRORS: Record<string, string> = {
  browser: "That link opened in a different browser than the one you asked from. Request a new link here, then open the email on this same device and browser.",
  expired: "That sign-in link has expired or was already used. Request a new one below.",
  link: "That sign-in link didn't work. Request a new one below.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSessionUser()) redirect("/today");
  const { error } = await searchParams;
  const msg = error ? (ERRORS[error] ?? ERRORS.link) : null;
  return (
    <main>
      <div className="auth panel stack">
        <div>
          <div className="eyebrow">Prep Ledger</div>
          <h2>Sign in</h2>
          <p className="muted" style={{ margin: "4px 0 0" }}>Plan meal prep, count macros, and track your daily targets. We&apos;ll email you a link, no password needed.</p>
        </div>
        {msg && <p className="status err" role="status">{msg}</p>}
        <LoginForm dev={devAuthEnabled()} />
      </div>
    </main>
  );
}
