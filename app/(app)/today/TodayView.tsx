"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { adaptive } from "@/lib/adaptive";
import { addDays, longDate, weekdayOf } from "@/lib/dates";
import { entriesByDay, leftOf, metaOf, orderedRecipes, planFor, quickChips, recipeById, statFor, targetsOn } from "@/lib/derive";
import { fmt, kgToLb, lbToKg, num, r1, r2, servLabel, showWeight } from "@/lib/format";
import { avgWindow } from "@/lib/adaptive";
import { perServing, servingGrams, sumMacros } from "@/lib/nutrition";
import { finishOptions } from "@/lib/optimizer";
import { scorecard } from "@/lib/scorecard";
import { restActive } from "@/lib/targets";
import type { AppData } from "@/server/data";
import { copyYesterdayAction, logPlanAllAction, logRecipeAction, quickAddAction, setDayTypeAction, unlogAction } from "@/server/actions/log";
import { adaptApplyAction, adaptSnoozeAction, weighInAction } from "@/server/actions/body";
import { CalorieHistory, WeightChart } from "@/components/Charts";
import { useSave } from "@/components/SaveStatus";
import { TargetsPanel } from "./TargetsPanel";
import { SnackIdeas } from "./SnackIdeas";

const CIRC = 2 * Math.PI * 52;

export function TodayView({ data }: { data: AppData }) {
  const { run } = useSave();
  const d = data;
  const byDay = useMemo(() => entriesByDay(d.log), [d.log]);
  const sf = useMemo(() => statFor(d, byDay), [d, byDay]);
  const entries = byDay.get(d.today) ?? [];
  const T = targetsOn(d, d.today);
  const t = sumMacros(entries);
  const rest = restActive(d.targets);
  const dayType = d.overrides[d.today] ?? d.weekdayTypes[weekdayOf(d.today)] ?? "training";
  const pct = T.kcal ? t.kcal / T.kcal : 0;

  return (
    <section className="view" aria-labelledby="today-h">
      <div className="view-head">
        <div>
          <div className="eyebrow">{longDate(d.today)}{rest ? ` · ${dayType === "rest" ? "Rest" : "Training"} day` : ""}</div>
          <h2 id="today-h">Daily macro goals</h2>
          <p>Log what you eat and see how close you are to today&apos;s targets.</p>
        </div>
        {rest && (
          <div className="seg" role="group" aria-label="Day type">
            {(["training", "rest"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={dayType === k} onClick={() => run(() => setDayTypeAction({ type: k }), { quiet: true })}>
                {k === "training" ? "Training day" : "Rest day"}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid2">
        <div className="stack">
          <div className="panel" data-testid="today-totals">
            <div className="today-top">
              <div className="ring">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <circle className="track" cx="60" cy="60" r="52" />
                  <circle className={`val${pct > 1.05 ? " over" : ""}`} cx="60" cy="60" r="52" strokeDasharray={CIRC.toFixed(2)} strokeDashoffset={(CIRC * (1 - Math.min(1, pct))).toFixed(2)} />
                </svg>
                <div className="center">
                  <b className="num" data-testid="kcal-eaten">{fmt(t.kcal)}</b>
                  <span>of {fmt(T.kcal)} kcal</span>
                </div>
              </div>
              <div className="macro-bars">
                {([["p", "Protein", t.p, T.p], ["c", "Carbs", t.c, T.c], ["f", "Fat", t.f, T.f]] as const).map(([k, n, v, goal]) => {
                  const w = goal ? Math.min(100, (v / goal) * 100) : 0;
                  const over = goal && v > goal * 1.1;
                  const hit = goal && v >= goal * 0.9;
                  return (
                    <div key={k} className={`mbar ${k}`}>
                      <div className="top">
                        <span><i className={`dot ${k}`} /><b>{n}</b></span>
                        <span className="num">{fmt(v)} / {fmt(goal)} g {over ? <span className="pill over">over</span> : hit ? <span className="pill on">hit</span> : null}</span>
                      </div>
                      <div className="track" role="progressbar" aria-label={n} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.round(v)}><div className="fill" style={{ width: `${w}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="left-line">
              {([["Calories", t.kcal, T.kcal, " kcal"], ["Protein", t.p, T.p, " g"], ["Carbs", t.c, T.c, " g"], ["Fat", t.f, T.f, " g"]] as const).map(([n, v, g, u]) => {
                const diff = g - v;
                return <span key={n}>{n}: <span><b>{fmt(Math.abs(diff))}{u}</b> {diff >= 0 ? "left" : "over"}</span></span>;
              })}
            </div>
          </div>
          <FinishMyDay d={d} T={T} eaten={t} />
          <div className="panel stack">
            <div className="view-head"><h3>Eaten today</h3><span className="note">{entries.length ? `${entries.length} item${entries.length > 1 ? "s" : ""}` : ""}</span></div>
            {entries.length ? (
              <ul className="log-list" data-testid="eaten-list">
                {entries.map((e) => (
                  <li key={e.id}>
                    <div>
                      <div className="nm">{e.name}</div>
                      <div className="mac">{e.grams ? `${fmt(e.grams)} g · ` : e.servings ? `${servLabel(e.servings)} · ` : ""}P {fmt(e.p)} · C {fmt(e.c)} · F {fmt(e.f)}</div>
                    </div>
                    <span className="num">{fmt(e.kcal)} kcal</span>
                    <button className="btn ghost small" type="button" aria-label={`Remove ${e.name}`} onClick={() => run(() => unlogAction({ id: e.id }))}>Remove</button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty">Nothing logged yet today. Tap a favorite, log today&apos;s plan, or copy yesterday.</div>
            )}
          </div>
          <Scorecard today={d.today} sf={sf} />
          <div className="panel hist stack">
            <div className="view-head"><h3>Calories, last 7 days</h3><span className="note">Dashed line is your target</span></div>
            <CalorieHistory
              days={Array.from({ length: 7 }, (_, i) => addDays(d.today, i - 6))}
              vals={Array.from({ length: 7 }, (_, i) => sumMacros(byDay.get(addDays(d.today, i - 6)) ?? []).kcal)}
              goals={Array.from({ length: 7 }, (_, i) => targetsOn(d, addDays(d.today, i - 6)).kcal)}
            />
          </div>
        </div>
        <div className="stack">
          <LogMeal d={d} todayLogged={entries} />
          <BodyWeight d={d} sf={sf} />
          <QuickAdd />
          <TargetsPanel d={d} />
        </div>
      </div>
    </section>
  );
}

function FinishMyDay({ d, T, eaten }: { d: AppData; T: AppData["targets"]["training"]; eaten: ReturnType<typeof sumMacros> }) {
  const { run } = useSave();
  const { rem, opts } = finishOptions(T, eaten, orderedRecipes(d), (id) => leftOf(d, id));
  return (
    <div className="panel stack" data-testid="finish">
      <div className="view-head"><h3>Finish my day</h3><span className="note">{rem.kcal > 0 ? `${fmt(rem.kcal)} kcal · ${fmt(Math.max(0, rem.p))} g protein left` : ""}</span></div>
      {rem.kcal < 120 ? (
        <div className="empty">{rem.kcal < -100 ? "You're over today's calories. Tomorrow is a fresh start." : "You've hit today's calories. Nice work."}</div>
      ) : opts.length ? (
        <div className="sugg">
          {opts.map((o) => {
            const r = recipeById(d, o.recipe.id)!;
            return (
              <div className="sugg-row" key={r.id}>
                <div>
                  <div className="nm">{r.name} {o.left ? <span className="pill on">{r2(o.left)} left in fridge</span> : null}</div>
                  <div className="mac">{servLabel(o.servings)} → {fmt(o.ps.kcal * o.servings)} kcal · P {fmt(o.ps.p * o.servings)} · C {fmt(o.ps.c * o.servings)} · F {fmt(o.ps.f * o.servings)}</div>
                </div>
                <button className="btn small" type="button" onClick={() => run(() => logRecipeAction({ recipeId: r.id, servings: o.servings }))}>Log</button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty">No recipe fits what&apos;s left. Try a snack idea below.</div>
      )}
      <SnackIdeas roomForSnack={rem.kcal >= 80} />
    </div>
  );
}

function Scorecard({ today, sf }: { today: string; sf: ReturnType<typeof statFor> }) {
  const s = scorecard(today, sf);
  return (
    <div className="panel stack">
      <div className="view-head"><h3>This week&apos;s scorecard</h3><span className="note">Last 7 days, not counting today</span></div>
      {!s.loggedDays ? (
        <div className="empty">Your scorecard fills in after your first full day of logging.</div>
      ) : (
        <>
          <div className="score" data-testid="scorecard">
            <div><b>{s.onDays}/7</b><span>days on target</span></div>
            <div><b>{s.streak}</b><span>day streak</span></div>
            <div><b className="num">{fmt(s.avgKcal)}</b><span>avg kcal (logged days)</span></div>
            <div><b className="num">{fmt(s.avgProtein)}g</b><span>avg protein</span></div>
          </div>
          <div className="weekdots" aria-hidden="true">
            {s.stats.map((x, i) => <i key={s.days[i]} className={!x ? "" : x.on ? "on" : "off"} />)}
          </div>
          <p className="note" style={{ margin: 0 }}>On target means calories within 10% and protein at 90% or more of that day&apos;s targets. Green = on target, orange = off, grey = not logged.</p>
        </>
      )}
    </div>
  );
}

function LogMeal({ d, todayLogged }: { d: AppData; todayLogged: AppData["log"] }) {
  const { run } = useSave();
  const recipes = orderedRecipes(d);
  const [rid, setRid] = useState(recipes[0]?.id ?? "");
  const [mode, setMode] = useState<"serv" | "g">("serv");
  const [amt, setAmt] = useState("1");
  const r = recipeById(d, rid);
  const sg = r ? servingGrams(r, metaOf(d, r.id).cookedWeightG) : null;
  const chips = quickChips(d);
  const wk = weekdayOf(d.today);
  const planned = planFor(d, wk);
  const loggedSlots = new Set(todayLogged.filter((e) => e.slot).map((e) => e.slot));
  const label = (x: (typeof recipes)[number]) => {
    const left = leftOf(d, x.id);
    return `${metaOf(d, x.id).favorite ? "★ " : ""}${x.name} — ${fmt(perServing(x).kcal)} kcal${left ? ` (${r2(left)} left)` : ""}`;
  };
  const mine = recipes.filter((x) => x.source !== "example");
  const examples = recipes.filter((x) => x.source === "example");

  const logSelected = () => {
    if (!r) return;
    const a = num(amt);
    if (a <= 0) return void run(async () => ({ ok: false as const, error: "Enter an amount above zero." }));
    if (mode === "g" && sg) void run(() => logRecipeAction({ recipeId: r.id, servings: a / sg.g, grams: a }));
    else void run(() => logRecipeAction({ recipeId: r.id, servings: a }));
  };

  return (
    <div className="panel stack" data-testid="log-meal">
      <h3>Log a meal</h3>
      {chips.length ? (
        <div>
          <div className="eyebrow" style={{ marginBottom: 6 }}>One tap · 1 serving</div>
          <div className="chips">
            {chips.map(({ r: c, star }) => {
              const left = leftOf(d, c.id);
              return (
                <button key={c.id} type="button" className="chip solid" onClick={() => run(() => logRecipeAction({ recipeId: c.id, servings: 1 }))}>
                  {star ? "★ " : ""}{c.name} <span className="k">{fmt(perServing(c).kcal)}{left ? ` · ${r2(left)} left` : ""}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="note" style={{ margin: 0 }}>Star recipes (★) to put them here for one-tap logging. Recent meals show up here too.</p>
      )}
      <div>
        <label htmlFor="t-rec">Recipe</label>
        <select id="t-rec" value={rid} onChange={(e) => { setRid(e.target.value); if (mode === "g") { const nr = recipeById(d, e.target.value); if (nr) setAmt(String(Math.round(servingGrams(nr, metaOf(d, nr.id).cookedWeightG).g))); } }}>
          {mine.length > 0 && <optgroup label="My recipes">{mine.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}</optgroup>}
          <optgroup label="Examples">{examples.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}</optgroup>
        </select>
      </div>
      <div className="row">
        <div style={{ width: 120 }}>
          <label htmlFor="t-mode">Amount in</label>
          <select id="t-mode" value={mode} onChange={(e) => { const m = e.target.value as "serv" | "g"; setMode(m); setAmt(m === "g" && sg ? String(Math.round(sg.g)) : "1"); }}>
            <option value="serv">Servings</option>
            <option value="g">Grams</option>
          </select>
        </div>
        <div style={{ width: 110 }}>
          <label htmlFor="t-amt">{mode === "g" ? "Grams" : "Servings"}</label>
          <input id="t-amt" type="number" inputMode="decimal" min={mode === "g" ? 5 : 0.25} step={mode === "g" ? 5 : 0.25} value={amt} onChange={(e) => setAmt(e.target.value)} />
        </div>
        <button className="btn primary" type="button" onClick={logSelected}>Log it</button>
      </div>
      <p className="note" style={{ margin: 0 }} data-testid="amt-hint">
        {r && sg
          ? mode === "g"
            ? sg.cooked
              ? `1 serving = ${fmt(sg.g)} g cooked (from your batch weight).`
              : `No cooked batch weight saved, so grams use raw weight (1 serving ≈ ${fmt(sg.g)} g raw). Weigh the cooked batch in the recipe for accuracy.`
            : `1 serving = ${fmt(perServing(r).kcal)} kcal · ${fmt(perServing(r).p)} g protein${sg.cooked ? ` · ${fmt(sg.g)} g cooked` : ""}`
          : ""}
      </p>
      {planned.length ? (
        <div className="stack" style={{ gap: 8, paddingTop: 10, borderTop: "1px solid var(--line)" }} data-testid="planned">
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <div className="eyebrow">On today&apos;s plan ({wk})</div>
            <button className="btn small primary" type="button" disabled={planned.every((p) => loggedSlots.has(p.slot))} onClick={() => run(() => logPlanAllAction({}))}>Log my whole plan</button>
          </div>
          {planned.map((p) => (
            <div className="plan-row" key={p.slot}>
              <span>
                <b>{p.slot}</b> · {p.recipe.name}
                <br />
                <span className="muted num" style={{ fontSize: ".8rem" }}>{servLabel(p.servings)} · {fmt(perServing(p.recipe).kcal * p.servings)} kcal</span>
              </span>
              {loggedSlots.has(p.slot) ? (
                <span className="pill on">logged</span>
              ) : (
                <button className="btn small" type="button" onClick={() => run(() => logRecipeAction({ recipeId: p.recipe.id, servings: p.servings, slot: p.slot }))}>Log</button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="note" style={{ margin: 0 }}>Nothing planned for {wk}. Fill in the <Link href="/plan">prep plan</Link> to log planned meals in one tap.</p>
      )}
      <div className="row"><button className="btn small" type="button" onClick={() => run(() => copyYesterdayAction({}))}>Copy yesterday</button></div>
    </div>
  );
}

function BodyWeight({ d, sf }: { d: AppData; sf: ReturnType<typeof statFor> }) {
  const { run } = useSave();
  const [w, setW] = useState("");
  const unit = d.weightUnit;
  const h = d.weighIns;
  const nowAvg = avgWindow(h, d.today, 7);
  const wkAgo = avgWindow(h, addDays(d.today, -7), 7);
  const goal = d.body?.goal ?? "maint";
  const a = adaptive(h, d.today, goal, sf);
  const snoozed = !!d.adaptSnoozeUntil && d.adaptSnoozeUntil > d.today;
  let adapt: React.ReactNode;
  if (!a.ready) {
    adapt = (
      <div className="callout warn"><b>Adaptive targets</b><span>Weigh in at least 3 times a week for two weeks and the app will check whether your targets are working. {a.recent ? `${a.recent} weigh-in${a.recent > 1 ? "s" : ""} so far.` : ""}</span></div>
    );
  } else {
    const rateTxt = `${a.ratePct >= 0 ? "+" : "−"}${Math.abs(a.ratePct).toFixed(2)}% of body weight per week`;
    if (!a.adj || snoozed)
      adapt = <div className="callout"><b>Adaptive targets: on track</b><span>Trend: {rateTxt}. {a.adj ? "You snoozed a suggestion; it will come back later." : "That fits your goal, so keep your current targets."}</span></div>;
    else if (!a.adherent)
      adapt = <div className="callout warn"><b>Adaptive targets</b><span>Trend: {rateTxt}. You were on target {a.onDays} of the last 14 days. Hit your targets on at least 8 days before changing them, so the data reflects the plan.</span></div>;
    else
      adapt = (
        <div className="callout" data-testid="adapt-suggest">
          <b>Suggested change: {a.adj > 0 ? "+" : "−"}{Math.abs(a.adj)} kcal a day</b>
          <span>Trend: {rateTxt}. {a.why} Protein stays the same; carbs and fat adjust.</span>
          <div className="row">
            <button className="btn small primary" type="button" onClick={() => run(() => adaptApplyAction({ adj: a.adj }))}>Apply to my targets</button>
            <button className="btn small ghost" type="button" onClick={() => run(() => adaptSnoozeAction({}))}>Not now</button>
          </div>
        </div>
      );
  }
  const save = () => {
    const v = num(w);
    const lb = unit === "kg" ? kgToLb(v) : v;
    if (!(lb >= 70 && lb <= 700)) return void run(async () => ({ ok: false as const, error: "Enter a realistic body weight." }));
    void run(() => weighInAction({ weight: v }), { onOk: () => setW("") });
  };
  return (
    <div className="panel stack wchart" data-testid="body-weight">
      <div className="view-head">
        <h3>Body weight</h3>
        <span className="note">{nowAvg ? `7-day average ${showWeight(nowAvg.avg, unit)}${wkAgo ? ` (${nowAvg.avg - wkAgo.avg >= 0 ? "+" : "−"}${showWeight(Math.abs(nowAvg.avg - wkAgo.avg), unit)} vs last week)` : ""}` : ""}</span>
      </div>
      <div className="row">
        <div style={{ width: 150 }}>
          <label htmlFor="w-in">Today&apos;s weight ({unit})</label>
          <input id="w-in" type="number" inputMode="decimal" step="0.1" min={unit === "kg" ? 32 : 70} placeholder={unit === "kg" ? String(r1(lbToKg(185))) : "185.0"} value={w} onChange={(e) => setW(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} />
        </div>
        <button className="btn" type="button" onClick={save}>Log weigh-in</button>
      </div>
      <WeightChart weighIns={h} today={d.today} unit={unit} />
      {adapt}
    </div>
  );
}

function QuickAdd() {
  const { run } = useSave();
  const [f, setF] = useState({ name: "", kcal: "", p: "", c: "", f: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const add = () =>
    run(() => quickAddAction({ name: f.name, kcal: num(f.kcal), p: num(f.p), c: num(f.c), f: num(f.f) }), { onOk: () => setF({ name: "", kcal: "", p: "", c: "", f: "" }) });
  return (
    <div className="panel stack" data-testid="quick-add">
      <h3>Quick add</h3>
      <p className="note" style={{ margin: 0 }}>For anything that isn&apos;t a saved recipe: a protein shake, a snack, a meal out. Leave kcal blank to work it out from the macros.</p>
      <div><label htmlFor="q-name">Name</label><input id="q-name" placeholder="Protein shake" value={f.name} onChange={set("name")} /></div>
      <div className="goal-grid" style={{ marginTop: 0 }}>
        <div><label htmlFor="q-k">kcal</label><input id="q-k" type="number" inputMode="decimal" min={0} value={f.kcal} onChange={set("kcal")} /></div>
        <div><label htmlFor="q-p">Protein g</label><input id="q-p" type="number" inputMode="decimal" min={0} value={f.p} onChange={set("p")} /></div>
        <div><label htmlFor="q-c">Carbs g</label><input id="q-c" type="number" inputMode="decimal" min={0} value={f.c} onChange={set("c")} /></div>
        <div><label htmlFor="q-f">Fat g</label><input id="q-f" type="number" inputMode="decimal" min={0} value={f.f} onChange={set("f")} /></div>
      </div>
      <div><button className="btn" type="button" onClick={add}>Add to today</button></div>
    </div>
  );
}
