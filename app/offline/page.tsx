export const dynamic = "force-static";

export default function OfflinePage() {
  return (
    <main className="auth">
      <div className="panel">
        <h1>You&apos;re offline</h1>
        <p className="muted">
          Prep Ledger needs a connection to load and save your data. Check your Wi-Fi or signal, then try again.
        </p>
        <a className="btn primary" href="/today">Try again</a>
      </div>
    </main>
  );
}
