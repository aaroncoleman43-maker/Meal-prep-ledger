"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addDays, shortDate, weekdayOf } from "@/lib/dates";
import { fmt, num, r0, r1, r2 } from "@/lib/format";
import { eatBy, isPastEatBy } from "@/lib/leftovers";
import { macroMismatch, MISMATCH_NOTE, normIngredient, perServing, scaleIngredient, servingGrams, totals } from "@/lib/nutrition";
import { DAYS, SLOTS, type IngredientData, type Macros, type RecipeData, type RecipeMeta, type Slot, type Weekday } from "@/lib/types";
import { logMacrosAction, logRecipeAction } from "@/server/actions/log";
import { addToPlanAction } from "@/server/actions/plan";
import {
  batchClearAction, batchCookedAction, copyRecipeAction, deleteRecipeAction, saveCookedWeightAction, saveRecipeAction, toggleFavoriteAction, updateIngredientsAction,
} from "@/server/actions/recipes";
import { ConfirmButton } from "./ConfirmButton";
import { useSave } from "./SaveStatus";
import { useTimer } from "./Timers";
import { useAi } from "./useAi";

export type DetailCtx = "example" | "saved" | "draft";

interface Props {
  recipe: RecipeData;
  ctx: DetailCtx;
  meta: RecipeMeta;
  goals: Macros;
  today: string;
  onDraftChange?: (r: RecipeData) => void;
  onDraftSaved?: (id: string) => void;
  startEditing?: boolean;
}

type EditRow = IngredientData & { base?: IngredientData; isNew?: boolean };

const toInput = (i: IngredientData) => ({ ...normIngredient(i), edited: !!i.edited, sourceType: i.sourceType ?? "estimate", fdcId: i.fdcId ?? null });

export function RecipeDetail({ recipe: r, ctx, meta, goals, today, onDraftChange, onDraftSaved, startEditing }: Props) {
  const { run } = useSave();
  const router = useRouter();
  const startTimer = useTimer();
  const [edit, setEdit] = useState<{ rows: EditRow[]; servings: string } | null>(() => (startEditing && ctx !== "example" ? { rows: r.ingredients.map((i) => ({ ...i, base: i })), servings: String(r.servings) } : null));
  const [view, setView] = useState<"detail" | "labels">("detail");
  const [cw, setCw] = useState(meta.cookedWeightG ? String(meta.cookedWeightG) : "");
  const [rb, setRb] = useState({ p: "", k: "" });
  const [rbMsg, setRbMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [undo, setUndo] = useState<{ recipeId: string; previous: IngredientData[]; previousTips: string[]; servings: number } | null>(null);
  const [stepsMsg, setStepsMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [planDay, setPlanDay] = useState<Weekday>(weekdayOf(today));
  const [planSlot, setPlanSlot] = useState<Slot>("Lunch");
  const [done, setDone] = useState<Set<number>>(new Set());
  const rebalanceAi = useAi<{ recipeId: string; copied: boolean; previous: IngredientData[]; previousTips: string[]; servings: number }>("/api/ai/rebalance");
  const stepsAi = useAi<{ ok: true }>("/api/ai/steps");

  const ps = perServing(r);
  const t = totals(r);
  const sg = servingGrams(r, meta.cookedWeightG);
  const gp = (v: number, goal: number) => (goal ? `${Math.round((v / goal) * 100)}%` : "");
  const editedCount = r.ingredients.filter((i) => i.edited).length;

  const draftInput = () => ({
    source: "ai" as const, name: r.name, servings: r.servings, prepMinutes: r.prepMinutes, cookMinutes: r.cookMinutes, equipment: r.equipment,
    ingredients: r.ingredients.map(toInput), steps: r.steps, storage: r.storage, tips: r.tips,
  });
  const saveDraft = async () => {
    const res = await run(() => saveRecipeAction(draftInput()));
    if (res?.ok && res.id) onDraftSaved?.(res.id);
    return res?.ok ? res.id : undefined;
  };

  const startEdit = () => setEdit({ rows: r.ingredients.map((i) => ({ ...i, base: i })), servings: String(r.servings) });
  const saveEdit = () => {
    if (!edit) return;
    const rows = edit.rows
      .filter((i) => i.item.trim())
      .map((i) => {
        const changed = i.isNew || !i.base || (["item", "grams", "kcal", "protein", "carbs", "fat"] as const).some((f) => String(i[f]) !== String(i.base![f]));
        return { ...normIngredient({ ...i, edited: i.edited || changed }), edited: !!(i.edited || changed) };
      });
    const servings = Math.max(1, r0(edit.servings) || r.servings);
    if (ctx === "draft") {
      onDraftChange?.({ ...r, ingredients: rows, servings });
      setEdit(null);
      return;
    }
    void run(() => updateIngredientsAction({ recipeId: r.id, servings, ingredients: rows.map(toInput) }), { onOk: () => setEdit(null) });
  };
  const setRow = (idx: number, f: keyof IngredientData, v: string) => {
    if (!edit) return;
    const rows = [...edit.rows];
    const row = { ...rows[idx]! };
    if (f === "item" || f === "amount") row[f] = v;
    else if (f === "grams" && row.base && num(row.base.grams) > 0) Object.assign(row, scaleIngredient(row.base, num(v)), { item: row.item, amount: row.amount, grams: num(v) });
    else (row as unknown as Record<string, number>)[f] = num(v);
    rows[idx] = row;
    setEdit({ ...edit, rows });
  };

  const copyToEdit = async () => {
    const res = await run(() => copyRecipeAction({ recipeId: r.id }));
    if (res?.ok && res.id) router.push(`/recipes/${res.id}?edit=1`);
  };

  const rebalance = async () => {
    const p = r0(rb.p), k = r0(rb.k);
    if (!p && !k) return setRbMsg({ text: "Enter a protein or calorie target per serving.", err: true });
    setRbMsg(null);
    const res = await rebalanceAi.call({ recipeId: r.id, protein: p, kcal: k });
    if (!res.data) return setRbMsg({ text: res.error ?? "", err: !res.cancelled });
    setUndo({ recipeId: res.data.recipeId, previous: res.data.previous, previousTips: res.data.previousTips, servings: res.data.servings });
    setRbMsg({ text: "Rebalanced." });
    if (res.data.copied) router.push(`/recipes/${res.data.recipeId}`);
    else router.refresh();
  };
  const undoRebalance = () => {
    if (!undo) return;
    void run(() => updateIngredientsAction({ recipeId: undo.recipeId, servings: undo.servings, ingredients: undo.previous.map(toInput), tips: undo.previousTips }), {
      onOk: () => { setUndo(null); setRbMsg(null); },
    });
  };

  const writeSteps = async () => {
    setStepsMsg(null);
    const res = await stepsAi.call({ recipeId: r.id });
    if (res.data) router.refresh();
    else setStepsMsg({ text: res.error ?? "", err: true });
  };

  if (view === "labels") return <ContainerLabels r={r} meta={meta} today={today} onBack={() => setView("detail")} />;

  const left = meta.batchRemaining && meta.batchRemaining > 0 ? meta.batchRemaining : 0;
  const eb = meta.batchCookedOn ? eatBy(meta.batchCookedOn, r.storage?.fridgeDays) : null;

  return (
    <article className="recipe" data-testid="recipe-detail">
      <div className="recipe-head">
        <div>
          {ctx === "example" ? <span className="pill ex">Example</span> : ctx === "draft" ? <span className="pill">Not saved yet</span> : r.source === "import" ? <span className="pill">Imported</span> : null}
          <h2 style={{ marginTop: 6 }}>{r.name}</h2>
          <div className="meta">
            <span>Serves <b>{r.servings}</b></span>
            {r.prepMinutes ? <span>Prep <b>{r.prepMinutes} min</b></span> : null}
            {r.cookMinutes ? <span>Cook <b>{r.cookMinutes} min</b></span> : null}
            {r.equipment.length ? <span>{r.equipment.join(" · ")}</span> : null}
          </div>
        </div>
        {ctx !== "draft" && (
          <div className="row" style={{ alignItems: "center" }}>
            <button className="star" type="button" aria-pressed={meta.favorite} aria-label="Favorite" title="Favorite" onClick={() => run(() => toggleFavoriteAction({ recipeId: r.id }))}>{meta.favorite ? "★" : "☆"}</button>
          </div>
        )}
      </div>

      {ctx !== "draft" && (
        <div className="batch" data-testid="leftovers">
          {left ? (
            <>
              <span>🥡 <b>{r2(left)}</b> of {r2(meta.batchMade ?? r.servings)} servings left · cooked {shortDate(meta.batchCookedOn!)}{eb ? <> · {isPastEatBy(eb, today) ? <b style={{ color: "var(--warn)" }}>past</b> : null} eat by {shortDate(eb)}</> : null}</span>
              <button className="btn small ghost" type="button" onClick={() => run(() => batchClearAction({ recipeId: r.id }))}>Clear leftovers</button>
            </>
          ) : (
            <>
              <span>Cooked a batch? Track leftovers so logging counts them down.</span>
              <button className="btn small" type="button" onClick={() => run(() => batchCookedAction({ recipeId: r.id }))}>I cooked this batch</button>
            </>
          )}
        </div>
      )}

      <div className="recipe-body">
        <div className="nlabel" aria-label="Nutrition per serving" data-testid="nutrition-label">
          <div className="t">Nutrition Facts</div>
          <div className="s">{r.servings} servings per batch<br /><b>Serving size</b> 1 container ({sg.cooked ? `${fmt(sg.g)} g cooked` : `~${fmt(ps.g)} g raw`})</div>
          <div className="cal"><span>Calories</span><b className="num">{fmt(ps.kcal)}</b></div>
          <div className="hd">% of your daily goal</div>
          <div className="ln"><span><b>Protein</b> <span className="v">{r1(ps.p)}g</span></span><b className="v">{gp(ps.p, goals.p)}</b></div>
          <div className="ln"><span><b>Total Carbs</b> <span className="v">{r1(ps.c)}g</span></span><b className="v">{gp(ps.c, goals.c)}</b></div>
          <div className="ln"><span><b>Total Fat</b> <span className="v">{r1(ps.f)}g</span></span><b className="v">{gp(ps.f, goals.f)}</b></div>
          <div className="foot">Calories: {gp(ps.kcal, goals.kcal)} of your {fmt(goals.kcal)} kcal target. <b>Estimated</b> from typical USDA values{editedCount ? `; ${editedCount} ingredient${editedCount > 1 ? "s" : ""} edited by you` : ""}.</div>
        </div>
        <div className="stack" style={{ minWidth: 0 }}>
          <h3>Ingredients</h3>
          {edit ? (
            <>
              <div className="tbl-wrap">
                <table className="etable">
                  <thead><tr><th>Ingredient</th><th>Amount</th><th>g raw</th><th>kcal</th><th>P</th><th>C</th><th>F</th><th><span className="sr-only">Remove</span></th></tr></thead>
                  <tbody>
                    {edit.rows.map((i, idx) => (
                      <tr key={idx}>
                        <td><input type="text" aria-label={`Ingredient ${idx + 1}`} value={i.item} onChange={(e) => setRow(idx, "item", e.target.value)} /></td>
                        <td><input type="text" aria-label={`Amount ${idx + 1}`} value={i.amount} onChange={(e) => setRow(idx, "amount", e.target.value)} /></td>
                        {(["grams", "kcal", "protein", "carbs", "fat"] as const).map((f) => (
                          <td key={f}><input type="number" inputMode="decimal" step="any" min={0} aria-label={`${f} ${idx + 1}`} value={i[f]} onChange={(e) => setRow(idx, f, e.target.value)} /></td>
                        ))}
                        <td><button className="btn ghost small" type="button" aria-label={`Remove row ${idx + 1}`} onClick={() => setEdit({ ...edit, rows: edit.rows.filter((_, j) => j !== idx) })}>✕</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="row" style={{ alignItems: "center" }}>
                <button className="btn small" type="button" onClick={() => setEdit({ ...edit, rows: [...edit.rows, { item: "", amount: "", grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, isNew: true }] })}>Add ingredient</button>
                <div style={{ width: 110 }}><label htmlFor="ei-serv">Servings</label><input id="ei-serv" type="number" inputMode="numeric" min={1} max={48} value={edit.servings} onChange={(e) => setEdit({ ...edit, servings: e.target.value })} /></div>
              </div>
              <p className="note" style={{ margin: 0 }}>Changing grams scales that row&apos;s calories and macros automatically. You can also type exact numbers from a package label.</p>
              <div className="row">
                <button className="btn primary" type="button" onClick={saveEdit}>Save changes</button>
                <button className="btn ghost" type="button" onClick={() => setEdit(null)}>Cancel</button>
              </div>
            </>
          ) : (
            <>
              <div className="tbl-wrap">
                <table data-testid="ingredients">
                  <thead><tr><th>Ingredient</th><th>Amount</th><th>g raw</th><th>kcal</th><th>P</th><th>C</th><th>F</th></tr></thead>
                  <tbody>
                    {r.ingredients.map((i, idx) => (
                      <tr key={idx}>
                        <td>{i.item}{i.edited ? <span className="ed">edited</span> : null}</td>
                        <td>{i.amount}</td>
                        <td className="n">{fmt(i.grams)}</td><td className="n">{fmt(i.kcal)}</td><td className="n">{r1(i.protein)}</td><td className="n">{r1(i.carbs)}</td><td className="n">{r1(i.fat)}</td>
                      </tr>
                    ))}
                    <tr className="tot"><td>Whole batch</td><td /><td className="n">{fmt(t.g)}</td><td className="n">{fmt(t.kcal)}</td><td className="n">{r1(t.p)}</td><td className="n">{r1(t.c)}</td><td className="n">{r1(t.f)}</td></tr>
                    <tr className="per"><td>Per serving (÷{r.servings})</td><td>{sg.cooked ? `${fmt(sg.g)} g cooked` : ""}</td><td className="n">{fmt(ps.g)}</td><td className="n">{fmt(ps.kcal)}</td><td className="n">{r1(ps.p)}</td><td className="n">{r1(ps.c)}</td><td className="n">{r1(ps.f)}</td></tr>
                  </tbody>
                </table>
              </div>
              {macroMismatch(t) && <p className="note" style={{ margin: 0 }}>{MISMATCH_NOTE}</p>}
              <div className="row">
                {ctx === "example" ? (
                  <button className="btn small" type="button" onClick={copyToEdit}>Save a copy to edit</button>
                ) : (
                  <button className="btn small" type="button" onClick={startEdit}>Edit ingredients</button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {ctx !== "draft" && (
        <div className="tools">
          <div className="tool">
            <h4>Cooked batch weight</h4>
            <span className="note">Weigh the whole cooked batch once. Then you can log by grams and portion exactly.</span>
            <div className="row">
              <div style={{ width: 120 }}><label htmlFor={`cw-${r.id}`}>Grams</label><input id={`cw-${r.id}`} type="number" inputMode="numeric" min={0} step={1} placeholder={String(fmt(t.g)).replace(/,/g, "")} value={cw} onChange={(e) => setCw(e.target.value)} /></div>
              <button className="btn small" type="button" onClick={() => run(() => saveCookedWeightAction({ recipeId: r.id, grams: num(cw) }))}>Save</button>
            </div>
            {sg.cooked && <span className="note">1 serving = <b>{fmt(sg.g)} g</b> cooked</span>}
          </div>
          <div className="tool">
            <h4>Rebalance macros</h4>
            <span className="note">Claude adjusts amounts so each serving hits your numbers.</span>
            <div className="row">
              <div style={{ width: 96 }}><label htmlFor={`rb-p-${r.id}`}>Protein g</label><input id={`rb-p-${r.id}`} type="number" inputMode="numeric" min={0} placeholder={String(r0(ps.p))} value={rb.p} onChange={(e) => setRb({ ...rb, p: e.target.value })} /></div>
              <div style={{ width: 96 }}><label htmlFor={`rb-k-${r.id}`}>kcal</label><input id={`rb-k-${r.id}`} type="number" inputMode="numeric" min={0} placeholder={String(r0(ps.kcal))} value={rb.k} onChange={(e) => setRb({ ...rb, k: e.target.value })} /></div>
              {rebalanceAi.loading ? (
                <button className="btn small" type="button" onClick={rebalanceAi.stop}>Stop</button>
              ) : (
                <button className="btn small" type="button" onClick={rebalance}>Rebalance</button>
              )}
            </div>
            <p className={`status${rbMsg?.err ? " err" : ""}`} role="status">
              {rebalanceAi.loading ? <span className="thinking"><i />Rebalancing…</span> : rbMsg?.text}
              {undo && !rebalanceAi.loading && undo.recipeId === r.id && <> <button className="btn small ghost" type="button" onClick={undoRebalance}>Undo</button></>}
            </p>
          </div>
        </div>
      )}

      <div className="stack">
        <h3>How to cook it</h3>
        {r.steps.length ? (
          <ol className="steps" data-testid="steps">
            {r.steps.map((s, i) => {
              const title = s.title || `Step ${i + 1}`;
              return (
                <li key={i} className={done.has(i) ? "done" : ""}>
                  <div><div className="stitle">{title}</div><div className="stxt">{s.text}</div></div>
                  <div className="side">
                    {s.minutes ? <button className="btn small" type="button" onClick={() => startTimer(`${r.name}: ${title}`, s.minutes)}>⏱ {s.minutes} min</button> : null}
                    <input type="checkbox" aria-label={`Mark step ${i + 1} done`} checked={done.has(i)} onChange={(e) => { const n = new Set(done); if (e.target.checked) n.add(i); else n.delete(i); setDone(n); }} />
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="empty">
            No cooking steps yet.{" "}
            {ctx === "saved" && (stepsAi.loading ? <span className="thinking" role="status"><i />Writing the steps…</span> : <button className="btn small" type="button" onClick={writeSteps}>Write the steps</button>)}
            {stepsMsg && <p className={`status${stepsMsg.err ? " err" : ""}`} role="status">{stepsMsg.text}</p>}
          </div>
        )}
      </div>

      {r.storage && (
        <div className="store-box">
          <div><div className="eyebrow">Fridge</div>{r.storage.fridgeDays ? `${r.storage.fridgeDays} days` : "—"}</div>
          <div><div className="eyebrow">Freezer</div>{r.storage.freezer || "—"}</div>
          <div><div className="eyebrow">Reheat</div>{r.storage.reheat || "—"}</div>
        </div>
      )}
      {r.tips.length > 0 && (
        <div>
          <div className="eyebrow" style={{ marginBottom: 4 }}>Tips</div>
          <ul style={{ margin: 0, paddingLeft: 18 }}>{r.tips.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      )}

      <div className="actions">
        {ctx === "draft" && <button className="btn primary" type="button" onClick={saveDraft}>Save to recipes</button>}
        <button
          className="btn"
          type="button"
          onClick={() => (ctx === "draft" ? run(() => logMacrosAction({ name: r.name, servings: 1, kcal: ps.kcal, p: ps.p, c: ps.c, f: ps.f })) : run(() => logRecipeAction({ recipeId: r.id, servings: 1 })))}
        >
          Log 1 serving today
        </button>
        <span className="row" style={{ gap: 6, alignItems: "center" }}>
          <select aria-label="Day" value={planDay} onChange={(e) => setPlanDay(e.target.value as Weekday)}>{DAYS.map((x) => <option key={x}>{x}</option>)}</select>
          <select aria-label="Meal" value={planSlot} onChange={(e) => setPlanSlot(e.target.value as Slot)}>{SLOTS.map((x) => <option key={x}>{x}</option>)}</select>
          <button
            className="btn"
            type="button"
            onClick={async () => {
              const id = ctx === "draft" ? await saveDraft() : r.id;
              if (id) void run(() => addToPlanAction({ weekday: planDay, slot: planSlot, recipeId: id }));
            }}
          >
            Add to plan
          </button>
        </span>
        {ctx !== "draft" && <button className="btn" type="button" onClick={() => setView("labels")}>Container labels</button>}
        {ctx === "saved" && (
          <ConfirmButton
            label="Delete recipe"
            confirmLabel="Tap again to delete"
            className="btn ghost danger"
            style={{ marginLeft: "auto" }}
            onConfirm={() => run(() => deleteRecipeAction({ recipeId: r.id }), { onOk: () => router.push("/recipes") })}
          />
        )}
      </div>
    </article>
  );
}

function ContainerLabels({ r, meta, today, onBack }: { r: RecipeData; meta: RecipeMeta; today: string; onBack: () => void }) {
  const { run } = useSave();
  const ps = perServing(r);
  const sg = servingGrams(r, meta.cookedWeightG);
  const made = meta.batchCookedOn ?? today;
  const n = Math.max(1, Math.round(meta.batchRemaining && meta.batchRemaining > 0 ? meta.batchRemaining : r.servings));
  const fd = r.storage?.fridgeDays ? addDays(made, r.storage.fridgeDays) : null;
  const txt = `${r.name}\n${fmt(ps.kcal)} kcal · P ${fmt(ps.p)}g · C ${fmt(ps.c)}g · F ${fmt(ps.f)}g${sg.cooked ? ` · ${fmt(sg.g)} g` : ""}\nMade ${shortDate(made)}${fd ? ` · Eat by ${shortDate(fd)}` : ""}${r.storage?.reheat ? `\nReheat: ${r.storage.reheat}` : ""}`;
  const copy = () =>
    run(async () => {
      try {
        await navigator.clipboard.writeText(Array.from({ length: n }, () => txt).join("\n\n"));
        return { ok: true as const, message: "Copied" };
      } catch {
        const el = document.querySelector(".labels");
        if (el) { const rg = document.createRange(); rg.selectNodeContents(el); const s = getSelection(); s?.removeAllRanges(); s?.addRange(rg); }
        return { ok: false as const, error: "Copy is blocked here. The text is selected so you can copy it." };
      }
    });
  return (
    <div className="stack" data-testid="labels">
      <div className="recipe-head">
        <div>
          <div className="eyebrow">Container labels</div>
          <h2>{r.name}</h2>
          <p className="note" style={{ margin: "4px 0 0" }}>{n} labels. Copy the text into a label maker or notes app, or write them on masking tape.</p>
        </div>
        <div className="row">
          <button className="btn primary" type="button" onClick={copy}>Copy label text</button>
          <button className="btn ghost" type="button" onClick={onBack}>Back to recipe</button>
        </div>
      </div>
      <div className="labels">
        {Array.from({ length: n }, (_, i) => (
          <div className="clabel" key={i}>
            <span className="n">{r.name}</span>
            <span className="m">{fmt(ps.kcal)} kcal · P{fmt(ps.p)} C{fmt(ps.c)} F{fmt(ps.f)}{sg.cooked ? ` · ${fmt(sg.g)}g` : ""}</span>
            <span className="d"><span>Made {shortDate(made)}</span><span>{fd ? `Eat by ${shortDate(fd)}` : ""}</span></span>
            {r.storage?.reheat && <span className="d"><span>Reheat: {r.storage.reheat}</span></span>}
            <span className="d"><span>{i + 1} of {n}</span></span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const BackToRecipes = () => <Link className="back" href="/recipes">← All recipes</Link>;
