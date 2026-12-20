"use client";
import { useMemo, useState } from "react";
import { fmt, lbToKg, num, r0, r1 } from "@/lib/format";
import { ACTIVITY, bodyError, calcTargets, GOALS, goalCheckText, suggestRest, type BodyInput } from "@/lib/targets";
import type { Activity, Goal, Macros, Sex } from "@/lib/types";
import type { AppData } from "@/server/data";
import { applyCalcAction, saveSettingsAction, saveTargetsAction } from "@/server/actions/body";
import { signOut } from "@/server/actions/auth";
import { useSave } from "@/components/SaveStatus";

type MacroForm = Record<"kcal" | "p" | "c" | "f", string>;
const toForm = (m: Macros | null): MacroForm => ({ kcal: m ? String(m.kcal) : "", p: m ? String(m.p) : "", c: m ? String(m.c) : "", f: m ? String(m.f) : "" });
const fromForm = (f: MacroForm): Macros => ({ kcal: num(f.kcal), p: num(f.p), c: num(f.c), f: num(f.f) });

export function TargetsPanel({ d }: { d: AppData }) {
  const { run } = useSave();
  const lastLb = d.weighIns[d.weighIns.length - 1]?.weightLb;
  const cm = d.body?.heightCm ?? 0;
  const [body, setBody] = useState({
    unit: d.weightUnit,
    weight: lastLb ? String(d.weightUnit === "kg" ? r1(lbToKg(lastLb)) : r1(lastLb)) : "",
    ft: cm ? String(Math.floor(cm / 2.54 / 12)) : "",
    inches: cm ? String(Math.round(cm / 2.54) % 12) : "",
    cm: cm ? String(Math.round(cm)) : "",
    age: d.body ? String(d.body.age) : "",
    sex: (d.body?.sex ?? "male") as Sex,
    activity: (d.body?.activity ?? "mod") as Activity,
    goal: (d.body?.goal ?? "cut") as Goal,
  });
  const [calc, setCalc] = useState<{ input: BodyInput; err: string } | null>(null);
  const [train, setTrain] = useState<MacroForm>(toForm(d.targets.training));
  const [restOn, setRestOn] = useState(d.targets.restDaysOn);
  const [rest, setRest] = useState<MacroForm>(toForm(d.targets.rest));
  const [settings, setSettings] = useState({ timezone: d.timezone, weightUnit: d.weightUnit, theme: d.theme });
  const zones = useMemo(() => {
    try {
      return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("timeZone");
    } catch {
      return [d.timezone];
    }
  }, [d.timezone]);

  const bodyInput = (): BodyInput => ({ unit: body.unit, weight: num(body.weight), ft: num(body.ft), inches: num(body.inches), cm: num(body.cm), age: r0(body.age), sex: body.sex, activity: body.activity, goal: body.goal });
  const result = calc && !calc.err ? calcTargets(calc.input) : null;
  const setB = (k: keyof typeof body) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setBody({ ...body, [k]: e.target.value });

  const toggleRest = (on: boolean) => {
    setRestOn(on);
    if (on && !num(rest.kcal)) setRest(toForm(suggestRest(fromForm(train))));
  };

  return (
    <details className="panel goals" open={!d.body} data-testid="targets-panel">
      <summary>Daily targets</summary>
      <div className="calc stack">
        <div>
          <div className="eyebrow">Calculate from your body weight</div>
          <p className="note" style={{ margin: "2px 0 0" }}>Enter your stats and goal. Targets use the Mifflin-St Jeor equation and protein set by body weight.</p>
        </div>
        <div className="calc-grid">
          <div>
            <label htmlFor="c-wt">Body weight</label>
            <div className="unit-in">
              <input id="c-wt" type="number" inputMode="decimal" min={30} step={0.1} value={body.weight} onChange={setB("weight")} />
              <select id="c-wu" aria-label="Weight unit" value={body.unit} onChange={setB("unit")}><option value="lb">lb</option><option value="kg">kg</option></select>
            </div>
          </div>
          {body.unit === "lb" ? (
            <div>
              <label htmlFor="c-hft">Height</label>
              <div className="unit-in">
                <input id="c-hft" type="number" inputMode="numeric" min={3} max={8} aria-label="Feet" value={body.ft} onChange={setB("ft")} /><span className="u">ft</span>
                <input id="c-hin" type="number" inputMode="numeric" min={0} max={11} aria-label="Inches" value={body.inches} onChange={setB("inches")} /><span className="u">in</span>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="c-hcm">Height</label>
              <div className="unit-in"><input id="c-hcm" type="number" inputMode="numeric" min={100} max={250} value={body.cm} onChange={setB("cm")} /><span className="u">cm</span></div>
            </div>
          )}
          <div><label htmlFor="c-age">Age</label><input id="c-age" type="number" inputMode="numeric" min={18} max={100} value={body.age} onChange={setB("age")} /></div>
          <div><label htmlFor="c-sex">Sex</label><select id="c-sex" value={body.sex} onChange={setB("sex")}><option value="male">Male</option><option value="female">Female</option></select></div>
          <div className="wide">
            <label htmlFor="c-act">Activity</label>
            <select id="c-act" value={body.activity} onChange={setB("activity")}>{Object.entries(ACTIVITY).map(([k, v]) => <option key={k} value={k}>{v.option}</option>)}</select>
          </div>
          <div className="wide">
            <label htmlFor="c-goal">Goal</label>
            <select id="c-goal" value={body.goal} onChange={setB("goal")}>{Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v.option}</option>)}</select>
          </div>
        </div>
        <div className="row"><button className="btn" type="button" onClick={() => { const input = bodyInput(); setCalc({ input, err: bodyError(input) }); }}>Calculate my targets</button></div>
        <div data-testid="calc-result">
          {calc?.err && <p className="status err" role="status">{calc.err}</p>}
          {result && calc && (
            <div className="calc-out">
              <div><div className="eyebrow">{GOALS[calc.input.goal].label} · daily target</div><span className="big num">{fmt(result.kcal)}</span> <span className="muted">kcal</span></div>
              <div className="macs">
                <div><span className="note"><i className="dot p" />Protein</span><b>{result.p} g</b></div>
                <div><span className="note"><i className="dot c" />Carbs</span><b>{result.c} g</b></div>
                <div><span className="note"><i className="dot f" />Fat</span><b>{result.f} g</b></div>
              </div>
              <div className="why">
                Your body burns about <b>{fmt(result.bmr)}</b> kcal at rest. At a {ACTIVITY[calc.input.activity].label} level (×{ACTIVITY[calc.input.activity].factor}) maintenance is about <b>{fmt(result.tdee)}</b> kcal
                {GOALS[calc.input.goal].adj ? `, so the target is ${GOALS[calc.input.goal].adj > 0 ? "+" : "−"}${Math.abs(GOALS[calc.input.goal].adj * 100)}%` : ""}. Protein is {GOALS[calc.input.goal].pro} g per lb of body weight, fat is 25% of calories, and carbs fill the rest.
                {result.floored ? " The target was raised to a safe minimum; consider a smaller deficit." : ""}
                {result.goalWeightNote ? " With a lot of weight to lose, many coaches base protein on goal weight instead." : ""}
              </div>
              <div className="row">
                <button className="btn primary" type="button" onClick={() => run(() => applyCalcAction(calc.input), { onOk: () => { setTrain(toForm(result)); setCalc(null); } })}>Use these targets</button>
                <span className="note">Saves your weight as today&apos;s weigh-in.</span>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="eyebrow" style={{ marginTop: 16 }}>{restOn ? "Training-day targets" : "Your targets"}</div>
      <MacroInputs prefix="g" value={train} onChange={setTrain} />
      <p className="note">{goalCheckText(fromForm(train))}</p>
      <label className="check" style={{ marginTop: 8 }}><input type="checkbox" checked={restOn} onChange={(e) => toggleRest(e.target.checked)} /> Use different targets on rest days</label>
      {restOn && (
        <div>
          <div className="eyebrow" style={{ marginTop: 12 }}>Rest-day targets</div>
          <MacroInputs prefix="r" value={rest} onChange={setRest} />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn small" type="button" onClick={() => setRest(toForm(suggestRest(fromForm(train))))}>Suggest from training targets</button>
            <span className="note">Same protein, about 10% fewer calories, taken from carbs.</span>
          </div>
        </div>
      )}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn primary" type="button" onClick={() => run(() => saveTargetsAction({ training: fromForm(train), restOn, rest: restOn ? fromForm(rest) : null }))}>Save targets</button>
      </div>

      <div className="eyebrow" style={{ marginTop: 20 }}>Settings</div>
      <div className="settings-grid" style={{ marginTop: 8 }}>
        <div>
          <label htmlFor="s-tz">Time zone</label>
          <select id="s-tz" value={settings.timezone} onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}>{zones.map((z) => <option key={z}>{z}</option>)}</select>
        </div>
        <div>
          <label htmlFor="s-unit">Weight unit</label>
          <select id="s-unit" value={settings.weightUnit} onChange={(e) => setSettings({ ...settings, weightUnit: e.target.value as "lb" | "kg" })}><option value="lb">Pounds (lb)</option><option value="kg">Kilograms (kg)</option></select>
        </div>
        <div>
          <label htmlFor="s-theme">Theme</label>
          <select id="s-theme" value={settings.theme} onChange={(e) => setSettings({ ...settings, theme: e.target.value as "system" | "light" | "dark" })}><option value="system">Match my device</option><option value="light">Light</option><option value="dark">Dark</option></select>
        </div>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" type="button" onClick={() => run(() => saveSettingsAction(settings), { onOk: () => { const r = document.documentElement; if (settings.theme === "system") delete r.dataset.theme; else r.dataset.theme = settings.theme; } })}>Save settings</button>
        <a className="btn ghost" href="/settings/import">Import from the old app</a>
        <form action={signOut}><button className="btn ghost" type="submit">Sign out</button></form>
      </div>
    </details>
  );
}

function MacroInputs({ prefix, value, onChange }: { prefix: string; value: MacroForm; onChange: (v: MacroForm) => void }) {
  const fields = [["kcal", "Calories"], ["p", "Protein g"], ["c", "Carbs g"], ["f", "Fat g"]] as const;
  return (
    <div className="goal-grid">
      {fields.map(([k, label]) => (
        <div key={k}>
          <label htmlFor={`${prefix}-${k}`}>{label}</label>
          <input id={`${prefix}-${k}`} type="number" inputMode="numeric" min={k === "kcal" ? 800 : 0} step={k === "kcal" ? 10 : 1} value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })} />
        </div>
      ))}
    </div>
  );
}
