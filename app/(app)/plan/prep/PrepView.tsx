"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { localTimeline, planBatches } from "@/lib/derive";
import { fmt, r2 } from "@/lib/format";
import type { AppData } from "@/server/data";
import { prepDoneAction } from "@/server/actions/recipes";
import { useSave } from "@/components/SaveStatus";
import { useTimer } from "@/components/Timers";
import { useAi } from "@/components/useAi";

type Plan = ReturnType<typeof localTimeline>;

export function PrepView({ d }: { d: AppData }) {
  const { run } = useSave();
  const router = useRouter();
  const startTimer = useTimer();
  const batches = planBatches(d);
  const { call, stop, loading } = useAi<Plan>("/api/ai/timeline");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !batches.length) return;
    started.current = true;
    void (async () => {
      const r = await call({});
      if (r.data?.tasks?.length) setPlan(r.data);
      else {
        setPlan(localTimeline(batches));
        setFallback(r.cancelled ? "Stopped." : r.error ?? "Claude couldn't plan a timeline.");
      }
    })();
  }, [batches, call]);

  if (!batches.length)
    return (
      <section className="view">
        <Link className="back" href="/plan">← Prep plan</Link>
        <div className="empty">Add meals to the plan first. Prep day merges every planned recipe into one cooking session.</div>
      </section>
    );

  const servings = batches.reduce((a, b) => a + b.servings, 0);
  return (
    <section className="view" aria-labelledby="prep-h">
      <Link className="back" href="/plan">← Prep plan</Link>
      <div className="recipe-page stack" data-testid="prep-day">
        <div className="recipe-head">
          <div>
            <div className="eyebrow">Prep day</div>
            <h2 id="prep-h">Cook the week in one session</h2>
            <p className="note" style={{ margin: "4px 0 0" }}>
              {batches.length} recipe{batches.length > 1 ? "s" : ""} · {fmt(servings)} servings{plan ? ` · about ${Math.floor(plan.totalMinutes / 60)} h ${plan.totalMinutes % 60} min` : ""}
            </p>
          </div>
        </div>
        <div className="tbl-wrap">
          <table>
            <thead><tr><th>Recipe</th><th>Batch size</th><th>Servings</th></tr></thead>
            <tbody>{batches.map((b) => <tr key={b.recipe.id}><td>{b.recipe.name}</td><td className="n">{r2(b.mult)}×</td><td className="n">{r2(b.servings)}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="note" style={{ margin: 0 }}>Scale each recipe&apos;s ingredients by its batch size. The shopping list already includes these amounts.</p>
        <h3>Timeline</h3>
        {loading || !plan ? (
          <>
            <p className="status" role="status"><span className="thinking"><i />Claude is merging your recipes into one timeline… this can take a minute.</span></p>
            <div className="row"><button className="btn small" type="button" onClick={stop}>Stop</button></div>
          </>
        ) : (
          <>
            {fallback && <p className="note" style={{ margin: 0 }} role="status">{fallback} Showing each recipe&apos;s steps in order instead of a merged timeline.</p>}
            <ol className="steps timeline" data-testid="timeline">
              {plan.tasks.map((t, i) => (
                <li key={i} data-at={`${Math.floor(t.start / 60)}:${String(t.start % 60).padStart(2, "0")}`} className={done.has(i) ? "done" : ""}>
                  <div><div className="rtag">{t.recipe}{t.kind === "passive" ? " · hands-off" : ""}</div><div className="stxt">{t.task}</div></div>
                  <div className="side">
                    {t.minutes ? <button className="btn small" type="button" onClick={() => startTimer(`${t.recipe}: ${t.task.slice(0, 40)}`, t.minutes)}>⏱ {t.minutes} min</button> : null}
                    <input type="checkbox" aria-label={`Mark task ${i + 1} done`} checked={done.has(i)} onChange={(e) => { const n = new Set(done); if (e.target.checked) n.add(i); else n.delete(i); setDone(n); }} />
                  </div>
                </li>
              ))}
            </ol>
            {plan.tips.length > 0 && <ul style={{ margin: 0, paddingLeft: 18 }}>{plan.tips.map((x, i) => <li key={i}>{x}</li>)}</ul>}
          </>
        )}
        <div className="actions">
          <button className="btn primary" type="button" onClick={() => run(() => prepDoneAction({}), { onOk: () => router.push("/plan") })}>Done: track all as leftovers</button>
          <span className="note">Sets each recipe&apos;s leftovers to the containers you just made, so logging counts them down.</span>
        </div>
      </div>
    </section>
  );
}
