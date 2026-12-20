import Link from "next/link";
import { requireUser } from "@/server/auth";
import { ImportForm } from "./ImportForm";

export const metadata = { title: "Import from the old app · Prep Ledger" };
export const dynamic = "force-dynamic";

export default async function ImportPage() {
  await requireUser();
  return (
    <section className="view" aria-labelledby="imp-h">
      <Link className="back" href="/today">← Today</Link>
      <div className="view-head">
        <div>
          <div className="eyebrow">One-time move</div>
          <h2 id="imp-h">Import from the old app</h2>
          <p>
            Paste the data saved by the original Prep Ledger page. Targets, body stats, your kitchen and the week plan replace what&apos;s here.
            Recipes, weigh-ins and logged days are added. Importing the same data twice won&apos;t create duplicates.
          </p>
        </div>
      </div>
      <div className="panel">
        <h3>How to get your old data</h3>
        <ol className="note" style={{ paddingLeft: 18, lineHeight: 1.6 }}>
          <li>The old page saved your data inside Claude, so it can&apos;t be downloaded from the page itself.</li>
          <li>Ask Claude in your Prep Leader project: &quot;Export my data from the old Prep Ledger page as JSON.&quot;</li>
          <li>Copy the JSON it gives you (it starts with {"{"} and ends with {"}"}), paste it below, and tap Check it.</li>
        </ol>
        <ImportForm />
      </div>
    </section>
  );
}
