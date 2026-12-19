import { kgToLb, lbToKg, num, r0 } from "./format";
import { weekdayOf } from "./dates";
import type { Activity, DayType, Goal, Macros, Sex, TargetSet, Weekday } from "./types";

export const ACTIVITY: Record<Activity, { factor: number; label: string; option: string }> = {
  sed: { factor: 1.2, label: "sedentary", option: "Sedentary: desk job, little exercise" },
  light: { factor: 1.375, label: "lightly active", option: "Light: 1–3 workouts a week" },
  mod: { factor: 1.55, label: "moderately active", option: "Moderate: 3–5 workouts a week" },
  high: { factor: 1.725, label: "very active", option: "Very active: 6–7 workouts a week" },
  athlete: { factor: 1.9, label: "athlete", option: "Athlete: twice-a-day training or physical job" },
};

export const GOALS: Record<Goal, { label: string; option: string; adj: number; pro: number }> = {
  cut: { label: "Lose fat", option: "Lose fat (20% under maintenance)", adj: -0.2, pro: 1.0 },
  maint: { label: "Maintain", option: "Maintain weight", adj: 0, pro: 0.8 },
  gain: { label: "Build muscle", option: "Build muscle (10% over maintenance)", adj: 0.1, pro: 0.9 },
};

export interface BodyInput {
  unit: "lb" | "kg";
  weight: number;
  ft: number;
  inches: number;
  cm: number;
  age: number;
  sex: Sex;
  activity: Activity;
  goal: Goal;
}

export const heightCm = (b: Pick<BodyInput, "unit" | "ft" | "inches" | "cm">) => (b.unit === "kg" ? num(b.cm) : (num(b.ft) * 12 + num(b.inches)) * 2.54);
export const weightLb = (b: Pick<BodyInput, "unit" | "weight">) => (b.unit === "kg" ? kgToLb(num(b.weight)) : num(b.weight));

/** Returns a user-facing error, or "" when the input is valid. */
export function bodyError(b: BodyInput): string {
  const lb = weightLb(b);
  const cm = heightCm(b);
  if (!(lb >= 70 && lb <= 700)) return "Enter your body weight (between 70 and 700 lb, or 32 and 318 kg).";
  if (!(cm >= 120 && cm <= 240)) return b.unit === "kg" ? "Enter your height in centimeters." : "Enter your height in feet and inches.";
  if (!(b.age >= 18 && b.age <= 100)) return "Enter your age. This calculator is for adults 18 and over.";
  return "";
}

export interface CalcResult extends Macros {
  bmr: number;
  tdee: number;
  floored: boolean;
  lb: number;
  goalWeightNote: boolean;
}

/** Mifflin-St Jeor targets with protein set by body weight. */
export function calcTargets(b: BodyInput): CalcResult {
  const lb = weightLb(b);
  const kg = lbToKg(lb);
  const cm = heightCm(b);
  const bmr = 10 * kg + 6.25 * cm - 5 * b.age + (b.sex === "male" ? 5 : -161);
  const tdee = bmr * ACTIVITY[b.activity].factor;
  const G = GOALS[b.goal];
  const floor = b.sex === "male" ? 1500 : 1200;
  const raw = tdee * (1 + G.adj);
  const floored = raw < floor;
  const kcal = Math.round(Math.max(raw, floor) / 10) * 10;
  const p = Math.round(lb * G.pro);
  const f = Math.round(Math.max((kcal * 0.25) / 9, lb * 0.3));
  const c = Math.max(50, Math.round((kcal - p * 4 - f * 9) / 4));
  return { bmr, tdee, kcal, p, c, f, floored, lb, goalWeightNote: b.goal === "cut" && lb > 250 };
}

/** Rest-day suggestion: same protein and fat, calories −10% (rounded to 10), carbs reduced by that drop ÷ 4. */
export function suggestRest(t: Macros): Macros {
  const drop = Math.round((t.kcal * 0.1) / 10) * 10;
  return { kcal: t.kcal - drop, p: t.p, c: Math.max(0, Math.round(t.c - drop / 4)), f: t.f };
}

/** The "your macros add up to…" note under the targets (5% tolerance, as in the prototype). */
export function goalCheckText(t: Macros): string {
  const implied = t.p * 4 + t.c * 4 + t.f * 9;
  const diff = implied - t.kcal;
  const f = (n: number) => r0(n).toLocaleString("en-US");
  return (
    `Your macros add up to ${f(implied)} kcal (4/4/9 per gram)` +
    (Math.abs(diff) > t.kcal * 0.05 ? ` — ${f(Math.abs(diff))} ${diff > 0 ? "above" : "below"} your calorie target.` : ", which matches your calorie target.")
  );
}

export interface DayTypeSources {
  overrides: Record<string, DayType>;
  weekdayTypes: Partial<Record<Weekday, DayType>>;
}

/** Per-date override → weekday setting → training. */
export function dayTypeFor(dk: string, src: DayTypeSources): DayType {
  return src.overrides[dk] ?? src.weekdayTypes[weekdayOf(dk)] ?? "training";
}

export const restActive = (t: TargetSet) => !!(t.restDaysOn && t.rest && t.rest.kcal);

export function targetsFor(dk: string, t: TargetSet, src: DayTypeSources): Macros {
  return restActive(t) && dayTypeFor(dk, src) === "rest" && t.rest ? t.rest : t.training;
}

export function targetsForWeekday(d: Weekday, t: TargetSet, weekdayTypes: DayTypeSources["weekdayTypes"]): Macros {
  return restActive(t) && (weekdayTypes[d] ?? "training") === "rest" && t.rest ? t.rest : t.training;
}

export const DEFAULT_TARGETS: Macros = { kcal: 2200, p: 180, c: 220, f: 70 };
