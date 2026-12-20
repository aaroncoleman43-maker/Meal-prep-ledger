"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AUTOFILL_DEFAULTS } from "@/lib/examples";
import { metaOf, orderedRecipes, planDayTotals, recipeById, targetsOnWeekday, todayWeekday } from "@/lib/derive";
import { fmt, num } from "@/lib/format";
import { perServing } from "@/lib/nutrition";
import { groupByAisle, shopCopyText, shopList } from "@/lib/shopping";
import { restActive } from "@/lib/targets";
import { DAYS, SLOTS, type Slot, type Weekday } from "@/lib/types";
import { IMPORT_MAX_CHARS } from "@/lib/prompts";
import type { AppData } from "@/server/data";
import { autofillAction, clearWeekAction, setPantryAction, setSlotAction, setWeekdayTypeAction } from "@/server/actions/plan";
import { ConfirmButton } from "@/components/ConfirmButton";
import { useSave } from "@/components/SaveStatus";
import { useAi } from "@/components/useAi";

export function PlanView({ d }: { d: AppData }) {
  const { run } = useSave();
  const recipes = orderedRecipes(d);
  const today = todayWeekday(d);
  const rest = restActive(d.targets);
  const slotOf = (w: Weekday, s: Slot) => {
    const p = d.plan.find((x) => x.weekday === w && x.slot === s);
    return p && recipeById(d, p.recipeId) ? p : null;
  };

  return (
    <section className="view" aria-labelledby="plan-h">
      <div className="view-head">
        <div>
          <div className="eyebrow">This week</div>
          <h2 id="plan-h">Prep plan</h2>
          <p>Assign recipes and servings to each meal. Daily totals are checked against your targets, and the shopping list adds up every ingredient.</p>
        </div>
        <div className="row">
          <Link className="btn primary" href="/plan/prep">Start prep day</Link>
          <ConfirmButton label="Clear week" confirmLabel="Tap again to clear" onConfirm={() => run(() => clearWeekAction({}))} />
        </div>
      </div>
      <Autofill d={d} />
      <ImportPlan />
      <div className="plan-wrap">
        <table className="plan" data-testid="plan-grid">
          <thead><tr><th>Day</th>{SLOTS.map((s) => <th key={s}>{s}</th>)}<th>Day total</th></tr></thead>
          <tbody>
            {DAYS.map((w) => {
              const T = targetsOnWeekday(d, w);
              const tot = planDayTotals(d, w);
              const dk = tot.kcal - T.kcal;
              return (
                <tr key={w} data-day={w}>
                  <td className={`day${w === today ? " is-today" : ""}`}>
                    {w}
                    {rest && (
                      <>
                        <br />
                        <select aria-label={`${w} day type`} value={d.weekdayTypes[w] ?? "training"} onChange={(e) => run(() => setWeekdayTypeAction({ weekday: w, type: e.target.value as "training" | "rest" }), { quiet: true })}>
                          <option value="training">Training</option>
                          <option value="rest">Rest</option>
                        </select>
                      </>
                    )}
                  </td>
                  {SLOTS.map((s) => {
                    const it = slotOf(w, s);
                    const r = it ? recipeById(d, it.recipeId) : null;
                    const ps = r ? perServing(r) : null;
                    return (
                      <td key={s}>
                        <div className="cell">
                          <select aria-label={`${w} ${s}`} value={it?.recipeId ?? ""} onChange={(e) => run(() => setSlotAction({ weekday: w, slot: s, recipeId: e.target.value || null, servings: it?.servings ?? 1 }), { quiet: true })}>
                            <option value="">—</option>
                            {recipes.map((x) => <option key={x.id} value={x.id}>{metaOf(d, x.id).favorite ? "★ " : ""}{x.name}{x.source === "example" ? " (example)" : ""}</option>)}
                          </select>
                          <ServingInput key={`${it?.recipeId}-${it?.servings}`} value={it?.servings ?? 1} disabled={!it} label={`${w} ${s} servings`} onCommit={(v) => it && run(() => setSlotAction({ weekday: w, slot: s, recipeId: it.recipeId, servings: v }), { quiet: true })} />
                        </div>
                        <div className="cell-mac">{it && ps ? `${fmt(ps.kcal * it.servings)} kcal · ${fmt(ps.p * it.servings)}P` : ""}</div>
                      </td>
                    );
                  })}
                  <td className="daytot">
                    {tot.kcal ? (
                      <>
                        <div className="k">
                          {fmt(tot.kcal)} kcal{" "}
                          {Math.abs(dk) <= T.kcal * 0.07 ? <span className="pill on">on target</span> : dk > 0 ? <span className="pill over">+{fmt(dk)}</span> : <span className="pill">−{fmt(-dk)}</span>}
                        </div>
                        <div className="muted">P {fmt(tot.p)} / {fmt(T.p)} · C {fmt(tot.c)} · F {fmt(tot.f)}</div>
                      </>
                    ) : (
                      <span className="muted">— of {fmt(T.kcal)}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ShoppingList d={d} />
    </section>
  );
}

function ServingInput({ value, disabled, label, onCommit }: { value: number; disabled: boolean; label: string; onCommit: (v: number) => void }) {
  const [v, setV] = useState(String(value));
  const commit = () => {
    const n = Math.max(0.25, num(v) || 1);
    if (n !== value) onCommit(n);
  };
  return <input type="number" inputMode="decimal" min={0.25} step={0.25} aria-label={label} disabled={disabled} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} />;
}

function Autofill({ d }: { d: AppData }) {
  const { run } = useSave();
  const recipes = orderedRecipes(d);
  const has = (id: string) => !!recipeById(d, id);
  const [picks, setPicks] = useState<Record<Slot, { a: string; b: string }>>(() =>
    Object.fromEntries(SLOTS.map((s) => [s, { a: has(AUTOFILL_DEFAULTS[s]) ? AUTOFILL_DEFAULTS[s] : "", b: "" }])) as Record<Slot, { a: string; b: string }>,
  );
  const [days, setDays] = useState<Set<Weekday>>(new Set(DAYS));
  const [status, setStatus] = useState<{ text: string; err?: boolean } | null>(null);
  const opt = (none: string) => (
    <>
      <option value="">{none}</option>
      {recipes.map((r) => <option key={r.id} value={r.id}>{metaOf(d, r.id).favorite ? "★ " : ""}{r.name} ({fmt(perServing(r).kcal)} kcal)</option>)}
    </>
  );
  const fill = async () => {
    const list = SLOTS.filter((s) => picks[s].a).map((s) => ({ slot: s, a: picks[s].a, b: picks[s].b || null }));
    const res = await run(() => autofillAction({ picks: list, days: DAYS.filter((x) => days.has(x)) }), { quiet: true });
    if (res) setStatus(res.ok ? { text: res.message ?? "" } : { text: res.error, err: true });
  };
  return (
    <details className="panel fold" data-testid="autofill">
      <summary>Auto-fill my week to my targets</summary>
      <div className="stack" style={{ marginTop: 12 }}>
        <p className="note" style={{ margin: 0 }}>Pick a recipe for each meal (add a second to alternate days). The planner sets servings from ½ to 2½ per meal so each day lands as close as it can to that day&apos;s targets.</p>
        <div className="af-grid">
          {SLOTS.map((s) => (
            <div className="af-slot" key={s}>
              <label htmlFor={`af-${s}-a`}>{s}</label>
              <select id={`af-${s}-a`} value={picks[s].a} onChange={(e) => setPicks({ ...picks, [s]: { ...picks[s], a: e.target.value } })}>{opt("Skip this meal")}</select>
              <select aria-label={`${s} alternate recipe`} value={picks[s].b} onChange={(e) => setPicks({ ...picks, [s]: { ...picks[s], b: e.target.value } })}>{opt("No alternate")}</select>
            </div>
          ))}
        </div>
        <div>
          <div className="eyebrow" style={{ marginBottom: 6 }}>Days to fill</div>
          <div className="daypick">
            {DAYS.map((w) => (
              <label key={w}><input type="checkbox" checked={days.has(w)} onChange={(e) => { const n = new Set(days); if (e.target.checked) n.add(w); else n.delete(w); setDays(n); }} /> {w}</label>
            ))}
          </div>
        </div>
        <div className="row"><button className="btn primary" type="button" onClick={fill}>Fill the week</button></div>
        <p className={`status${status?.err ? " err" : ""}`} role="status">{status?.text}</p>
      </div>
    </details>
  );
}

function ImportPlan() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<{ text: string; err?: boolean } | null>(null);
  const { call, stop, loading } = useAi<{ recipes: number; placed: number }>("/api/ai/import");
  const router = useRouter();
  const go = async () => {
    if (!text.trim()) return setStatus({ text: "Paste your plan into the box first.", err: true });
    setStatus(null);
    const r = await call({ text });
    if (r.data) {
      const { recipes: n, placed } = r.data;
      setStatus({ text: `Imported ${n} recipe${n > 1 ? "s" : ""} and filled ${placed} meal slot${placed === 1 ? "" : "s"}. Open any recipe to have Claude write its cooking steps.` });
      setText("");
      router.refresh();
    } else setStatus({ text: r.error ?? "", err: !r.cancelled });
  };
  return (
    <details className="panel fold" data-testid="import">
      <summary>Import a meal prep plan</summary>
      <div className="stack" style={{ marginTop: 12 }}>
        <p className="note" style={{ margin: 0 }}>Paste a plan from a coach, a notes app, or a spreadsheet. Claude pulls out each meal, estimates its macros, saves it to your recipes and fills the week.</p>
        <label htmlFor="imp-text" className="sr-only">Your plan</label>
        <textarea id="imp-text" rows={7} maxLength={IMPORT_MAX_CHARS} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={"Mon–Fri lunch: chicken, rice & broccoli (6 oz chicken, 1 cup rice)\nMon–Fri breakfast: overnight oats with protein powder\nDinners: turkey chili Mon/Wed/Fri, salmon & potatoes Tue/Thu"} />
        <div className="row">
          <button className="btn primary" type="button" disabled={loading} onClick={go}>Import plan</button>
          {loading && <button className="btn" type="button" onClick={stop}>Stop</button>}
          <span className="note">{text.length.toLocaleString("en-US")} / {IMPORT_MAX_CHARS.toLocaleString("en-US")} characters</span>
        </div>
        <p className={`status${status?.err ? " err" : ""}`} role="status">
          {loading ? <span className="thinking"><i />Reading your plan and estimating macros… this can take a minute or two.</span> : status?.text}
        </p>
      </div>
    </details>
  );
}

function ShoppingList({ d }: { d: AppData }) {
  const { run } = useSave();
  const [pantry, setPantry] = useState(() => new Set(d.pantry));
  const slots = d.plan.flatMap((p) => {
    const r = recipeById(d, p.recipeId);
    return r ? [{ recipe: r, servings: p.servings }] : [];
  });
  const { items, meals } = shopList(slots, pantry);
  const need = items.filter((i) => !i.have).length;
  const toggle = (key: string, have: boolean) => {
    const n = new Set(pantry);
    if (have) n.add(key); else n.delete(key);
    setPantry(n);
    void run(() => setPantryAction({ key, have }), { quiet: true });
  };
  const copy = () =>
    run(async () => {
      const text = shopCopyText(items);
      if (!text) return { ok: false as const, error: "Nothing left to buy." };
      try {
        await navigator.clipboard.writeText(text);
        return { ok: true as const, message: "Copied" };
      } catch {
        const el = document.querySelector(".shop-cols");
        if (el) { const rg = document.createRange(); rg.selectNodeContents(el); const s = getSelection(); s?.removeAllRanges(); s?.addRange(rg); }
        return { ok: false as const, error: "Copy is blocked here. The list is selected so you can copy it." };
      }
    });
  return (
    <div className="panel stack" data-testid="shopping">
      <div className="view-head">
        <div>
          <h3>Shopping list</h3>
          <p className="note" style={{ margin: "2px 0 0" }}>{meals ? `${meals} meal${meals > 1 ? "s" : ""} planned · ${need} item${need === 1 ? "" : "s"} to buy · tick what you already have.` : "Everything in this week's plan, grouped by aisle."}</p>
        </div>
        <button className="btn" type="button" onClick={copy}>Copy list</button>
      </div>
      {!items.length ? (
        <div className="empty">Add meals to the plan above and the shopping list builds itself.</div>
      ) : (
        <>
          <div className="shop-cols">
            {groupByAisle(items).map(([a, list]) => (
              <div className="aisle" key={a} data-aisle={a}>
                <h4>{a}</h4>
                <ul className="shop">
                  {list.map((i) => (
                    <li key={i.key} className={i.have ? "have" : ""}>
                      <input type="checkbox" aria-label={`Already have ${i.name}`} checked={i.have} onChange={(e) => toggle(i.key, e.target.checked)} />
                      <span className="nm">{i.name}</span>
                      <span className="buy"><b>{i.buy}</b><br />{fmt(i.g)} g needed</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="note" style={{ margin: 0 }}>Ticked items are things you already have; they&apos;re left out when you copy the list. Package sizes are rounded up to common store sizes.</p>
        </>
      )}
    </div>
  );
}
