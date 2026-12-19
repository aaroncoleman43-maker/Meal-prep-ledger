import { describe, expect, it } from "vitest";
import { bodyError, calcTargets, dayTypeFor, goalCheckText, suggestRest, targetsFor, targetsForWeekday, type BodyInput } from "@/lib/targets";

const base: BodyInput = { unit: "lb", weight: 185, ft: 5, inches: 10, cm: 0, age: 32, sex: "male", activity: "mod", goal: "cut" };

describe("Mifflin-St Jeor calculator", () => {
  it("matches the hand-checked example", () => {
    const t = calcTargets(base);
    expect(Math.round(t.bmr)).toBe(1795);
    expect(Math.round(t.tdee)).toBe(2783);
    expect(t).toMatchObject({ kcal: 2230, p: 185, c: 233, f: 62, floored: false, goalWeightNote: false });
  });
  it("gives the same answer in metric", () => {
    const t = calcTargets({ ...base, unit: "kg", weight: 185 * 0.453592, cm: 177.8 });
    expect(t).toMatchObject({ kcal: 2230, p: 185, c: 233, f: 62 });
  });
  it("applies the calorie floor and says so", () => {
    const t = calcTargets({ ...base, weight: 100, ft: 4, inches: 11, age: 80, sex: "female", activity: "sed" });
    expect(t.kcal).toBe(1200);
    expect(t.floored).toBe(true);
    const m = calcTargets({ ...base, weight: 110, ft: 5, inches: 0, age: 90, activity: "sed" });
    expect(m.kcal).toBe(1500);
  });
  it("adds the goal-weight note when cutting above 250 lb", () => {
    expect(calcTargets({ ...base, weight: 260 }).goalWeightNote).toBe(true);
    expect(calcTargets({ ...base, weight: 260, goal: "maint" }).goalWeightNote).toBe(false);
  });
  it("uses maintain and gain multipliers", () => {
    const m = calcTargets({ ...base, goal: "maint" });
    expect(m.kcal).toBe(2780);
    expect(m.p).toBe(148);
    const g = calcTargets({ ...base, goal: "gain" });
    expect(g.kcal).toBe(3060);
    expect(g.p).toBe(167);
  });
  it("never drops carbs below 50 g", () => {
    const t = calcTargets({ ...base, weight: 400, ft: 5, inches: 0, age: 90, activity: "sed" });
    expect(t.c).toBeGreaterThanOrEqual(50);
  });
});

describe("validation", () => {
  it("accepts adults in range", () => expect(bodyError(base)).toBe(""));
  it("rejects weight out of range", () => expect(bodyError({ ...base, weight: 60 })).toMatch(/body weight/));
  it("asks for feet and inches", () => expect(bodyError({ ...base, ft: 0, inches: 0 })).toBe("Enter your height in feet and inches."));
  it("asks for centimeters in metric", () => expect(bodyError({ ...base, unit: "kg", weight: 80, cm: 50 })).toBe("Enter your height in centimeters."));
  it("is for adults only", () => expect(bodyError({ ...base, age: 17 })).toMatch(/adults 18 and over/));
});

describe("rest-day targets", () => {
  it("suggests same protein and fat, 10% fewer calories from carbs", () => {
    expect(suggestRest({ kcal: 2230, p: 185, c: 233, f: 62 })).toEqual({ kcal: 2010, p: 185, c: 178, f: 62 });
  });
  const T = { training: { kcal: 2200, p: 180, c: 220, f: 70 }, rest: { kcal: 2000, p: 180, c: 170, f: 70 }, restDaysOn: true };
  const src = { overrides: { "2026-12-16": "training" as const }, weekdayTypes: { Wed: "rest" as const, Sun: "rest" as const } };
  it("override beats weekday beats training", () => {
    expect(dayTypeFor("2026-12-16", src)).toBe("training"); // Wednesday, overridden
    expect(dayTypeFor("2026-12-23", src)).toBe("rest"); // Wednesday
    expect(dayTypeFor("2026-12-21", src)).toBe("training"); // Monday
  });
  it("returns rest targets only when rest days are on", () => {
    expect(targetsFor("2026-12-20", T, src)).toBe(T.rest);
    expect(targetsFor("2026-12-20", { ...T, restDaysOn: false }, src)).toBe(T.training);
    expect(targetsForWeekday("Sun", T, src.weekdayTypes)).toBe(T.rest);
    expect(targetsForWeekday("Mon", T, src.weekdayTypes)).toBe(T.training);
  });
  it("explains whether macros add up", () => {
    expect(goalCheckText({ kcal: 2230, p: 185, c: 233, f: 62 })).toMatch(/matches your calorie target/);
    expect(goalCheckText({ kcal: 2000, p: 185, c: 233, f: 62 })).toMatch(/above your calorie target/);
  });
});
