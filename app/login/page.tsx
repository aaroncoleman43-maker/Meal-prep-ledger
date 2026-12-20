import { redirect } from "next/navigation";
import { devAuthEnabled, getSessionUser } from "@/server/auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in · Prep Ledger" };

export default async function LoginPage() {
  if (await getSessionUser()) redirect("/today");
  return (
    <main>
      <div className="auth panel stack">
        <div>
          <div className="eyebrow">Prep Ledger</div>
          <h2>Sign in</h2>
          <p className="muted" style={{ margin: "4px 0 0" }}>Plan meal prep, count macros, and track your daily targets. We&apos;ll email you a link, no password needed.</p>
        </div>
        <LoginForm dev={devAuthEnabled()} />
      </div>
    </main>
  );
}
