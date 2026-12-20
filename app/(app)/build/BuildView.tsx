"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EXAMPLES } from "@/lib/examples";
import { metaOf } from "@/lib/derive";
import { emptyMeta, EQUIPMENT, type RecipeData } from "@/lib/types";
import type { AppData } from "@/server/data";
import { saveKitchenAction } from "@/server/actions/kitchen";
import { RecipeDetail } from "@/components/RecipeDetail";
import { useSave } from "@/components/SaveStatus";
import { useAi } from "@/components/useAi";

const SUGGESTIONS = ["Beef & broccoli stir fry with rice", "Greek chicken sheet pan with potatoes", "Egg white breakfast burritos", "Salmon, quinoa and asparagus"];

export function BuildView({ d }: { d: AppData }) {
  const { run } = useSave();
  const router = useRouter();
  const [form, setForm] = useState({ meal: "", servings: "5", protein: "", notes: "" });
  const [draft, setDraft] = useState<RecipeData | null>(null);
  const [status, setStatus] = useState<{ text: string; err?: boolean } | null>(null);
  const [kitchen, setKitchen] = useState(d.kitchen);
  const { call, stop, loading } = useAi<{ recipe: RecipeData }>("/api/ai/recipe");

  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.meal.trim()) return setStatus({ text: "Describe the meal you want to prep first.", err: true });
    setStatus(null);
    const servings = Math.min(24, Math.max(1, Math.round(Number(form.servings)) || 1));
    const res = await call({ meal: form.meal.trim(), servings, protein: Number(form.protein) || 0, notes: form.notes.trim() });
    if (res.data) {
      setDraft(res.data.recipe);
      setStatus({ text: "Done. Save it to your recipes or add it straight to the plan." });
    } else setStatus({ text: res.error ?? "", err: !res.cancelled });
  };

  const example = d.recipes.find((r) => r.id === "ex-burrito") ?? EXAMPLES[0]!;
  return (
    <section className="view" aria-labelledby="build-h">
      <div className="view-head">
        <div>
          <div className="eyebrow">Meal builder</div>
          <h2 id="build-h">Type a meal, get the full breakdown</h2>
          <p>Claude lists every ingredient with weight, calories and macros, then writes the steps from raw ingredients to portioned containers.</p>
        </div>
      </div>
      <div className="build-grid">
        <div className="stack">
          <form className="panel stack" onSubmit={go}>
            <div>
              <label htmlFor="b-meal">What do you want to prep?</label>
              <textarea id="b-meal" rows={3} maxLength={600} placeholder="Honey garlic chicken thighs with jasmine rice and roasted broccoli" value={form.meal} onChange={(e) => setForm({ ...form, meal: e.target.value })} />
            </div>
            <div className="row">
              <div style={{ width: 100 }}><label htmlFor="b-serv">Servings</label><input id="b-serv" type="number" inputMode="numeric" min={1} max={24} value={form.servings} onChange={(e) => setForm({ ...form, servings: e.target.value })} /></div>
              <div style={{ width: 130 }}><label htmlFor="b-pro">Protein / serving</label><input id="b-pro" type="number" inputMode="numeric" min={0} max={150} placeholder="optional" value={form.protein} onChange={(e) => setForm({ ...form, protein: e.target.value })} /></div>
              <div className="grow"><label htmlFor="b-notes">Notes (optional)</label><input id="b-notes" maxLength={300} placeholder="Spicy, under 600 kcal" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: 6 }}>Try one</div>
              <div className="chips">
                {SUGGESTIONS.map((s) => <button key={s} type="button" className="chip" onClick={() => { setForm({ ...form, meal: s }); document.getElementById("b-meal")?.focus(); }}>{s}</button>)}
              </div>
            </div>
            <div className="row">
              <button className="btn primary" type="submit" disabled={loading}>Break it down</button>
              {loading && <button className="btn" type="button" onClick={stop}>Stop</button>}
            </div>
            <p className={`status${status?.err ? " err" : ""}`} role="status">
              {loading ? <span className="thinking"><i />Working out ingredients, macros and steps… this can take up to a minute.</span> : status?.text}
            </p>
            <p className="note" style={{ margin: 0 }}>Macros are estimates from typical USDA values for raw weights. You can edit any ingredient afterward.</p>
          </form>
          <details className="panel fold">
            <summary>Your kitchen</summary>
            <div className="stack" style={{ marginTop: 12 }}>
              <p className="note" style={{ margin: 0 }}>Saved once and applied to every recipe, import, rebalance and prep-day plan Claude makes.</p>
              <div><label htmlFor="k-style">How you eat</label><input id="k-style" maxLength={300} placeholder="High protein, mostly Mexican and Asian flavors" value={kitchen.style} onChange={(e) => setKitchen({ ...kitchen, style: e.target.value })} /></div>
              <div><label htmlFor="k-allergy">Allergies (always avoided)</label><input id="k-allergy" maxLength={300} placeholder="Peanuts, shellfish" value={kitchen.allergies} onChange={(e) => setKitchen({ ...kitchen, allergies: e.target.value })} /></div>
              <div><label htmlFor="k-dislike">Dislikes</label><input id="k-dislike" maxLength={300} placeholder="Mushrooms, cilantro" value={kitchen.dislikes} onChange={(e) => setKitchen({ ...kitchen, dislikes: e.target.value })} /></div>
              <div>
                <div className="eyebrow" style={{ marginBottom: 6 }}>Equipment you have</div>
                <div className="daypick">
                  {EQUIPMENT.map((e) => (
                    <label key={e}>
                      <input type="checkbox" checked={kitchen.equipment.includes(e)} onChange={(ev) => setKitchen({ ...kitchen, equipment: ev.target.checked ? [...kitchen.equipment, e] : kitchen.equipment.filter((x) => x !== e) })} /> {e}
                    </label>
                  ))}
                </div>
              </div>
              <div className="row"><button className="btn primary" type="button" onClick={() => run(() => saveKitchenAction({ ...kitchen, equipment: kitchen.equipment as (typeof EQUIPMENT)[number][] }))}>Save kitchen</button></div>
            </div>
          </details>
        </div>
        <div className="panel" data-testid="build-result">
          {draft ? (
            <RecipeDetail
              key={JSON.stringify(draft).length + draft.name}
              recipe={draft}
              ctx="draft"
              meta={emptyMeta()}
              goals={d.targets.training}
              today={d.today}
              onDraftChange={setDraft}
              onDraftSaved={(id) => { setDraft(null); setStatus(null); router.push(`/recipes/${id}`); }}
            />
          ) : (
            <>
              <p className="note" style={{ margin: "0 0 10px" }}>Here&apos;s what a breakdown looks like. Describe your own meal to make one.</p>
              <RecipeDetail recipe={example} ctx="example" meta={metaOf(d, example.id)} goals={d.targets.training} today={d.today} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
