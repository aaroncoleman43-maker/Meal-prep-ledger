import Link from "next/link";
import { metaOf, orderedRecipes } from "@/lib/derive";
import { fmt, r2 } from "@/lib/format";
import { perServing } from "@/lib/nutrition";
import { requireUser } from "@/server/auth";
import { loadAppData } from "@/server/data";

export const metadata = { title: "Recipes · Prep Ledger" };
export const dynamic = "force-dynamic";

export default async function RecipesPage() {
  const d = await loadAppData(await requireUser());
  const all = orderedRecipes(d);
  const mine = all.filter((r) => r.source !== "example");
  return (
    <section className="view" aria-labelledby="rec-h">
      <div className="view-head">
        <div>
          <div className="eyebrow">Library</div>
          <h2 id="rec-h">Recipes</h2>
          <p>Favorites first, with macros per serving and leftovers still in the fridge. Examples are included so you can try the planner right away.</p>
        </div>
        <Link className="btn primary" href="/build">New recipe</Link>
      </div>
      <div className="rgrid" data-testid="recipe-grid">
        {!mine.length && (
          <div className="empty" style={{ gridColumn: "1/-1" }}>
            You haven&apos;t saved any recipes yet. Build one in the <Link href="/build">meal builder</Link> or import a plan on the <Link href="/plan">prep plan</Link>.
          </div>
        )}
        {all.map((r) => {
          const ps = perServing(r);
          const m = metaOf(d, r.id);
          const left = m.batchRemaining && m.batchRemaining > 0 ? m.batchRemaining : 0;
          return (
            <Link key={r.id} className="rcard" href={`/recipes/${r.id}`} style={{ textDecoration: "none" }}>
              {m.favorite && <span className="fav" aria-label="Favorite">★</span>}
              <div className="chips">
                {r.source === "example" ? <span className="pill ex">Example</span> : r.source === "import" ? <span className="pill">Imported</span> : null}
                {left ? <span className="pill on">{r2(left)} left</span> : null}
              </div>
              <h3>{r.name}</h3>
              <div><span className="kc num">{fmt(ps.kcal)}</span> <span className="muted">kcal / serving · {r.servings} servings</span></div>
              <div className="mline">
                <span><i className="dot p" />{fmt(ps.p)}g</span>
                <span><i className="dot c" />{fmt(ps.c)}g</span>
                <span><i className="dot f" />{fmt(ps.f)}g</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
