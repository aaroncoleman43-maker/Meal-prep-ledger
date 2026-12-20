import Link from "next/link";
import { BottomNav, TopTabs } from "@/components/Nav";
import { SaveStatusProvider, SyncPill } from "@/components/SaveStatus";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TimerProvider } from "@/components/Timers";
import { ToastProvider } from "@/components/Toast";
import { requireUser } from "@/server/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <ToastProvider>
      <SaveStatusProvider>
        <TimerProvider>
          <header className="top">
            <div className="top-inner">
              <div className="brand">
                <h1><Link href="/today">Prep Ledger</Link></h1>
                <span className="tag">kcal · P · C · F</span>
              </div>
              <TopTabs />
              <div className="top-actions">
                <SyncPill />
                <ThemeToggle />
              </div>
            </div>
          </header>
          <BottomNav />
          <main>{children}</main>
        </TimerProvider>
      </SaveStatusProvider>
    </ToastProvider>
  );
}
