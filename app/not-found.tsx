import Link from "next/link";

export default function NotFound() {
  return (
    <main className="auth">
      <div className="panel">
        <h1>That page isn&apos;t here</h1>
        <p className="muted">The link may be old, or the recipe was deleted.</p>
        <Link className="btn primary" href="/today">Go to Today</Link>
      </div>
    </main>
  );
}
