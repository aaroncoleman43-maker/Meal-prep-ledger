import { describe, expect, it } from "vitest";
import { legacySummary, parseLegacy } from "@/lib/legacy-import";

// Numbers below come from the built-in example recipes (Chicken Burrito Bowls, Lean Turkey Chili),
// never invented.
const old = {
  goals: {
    kcal: 2230, p: 185, c: 233, f: 62, restOn: true, rest: { kcal: 2010, p: 185, c: 178, f: 62 }, adaptSnooze: "2026-12-30",
    body: { unit: "lb", weight: 185, ft: 5, in: 10, cm: 0, age: 32, sex: "male", activity: "mod", goal: "cut", history: [{ d: "2026-12-18", lb: 185 }, { d: "bad", lb: 180 }] },
  },
  recipes: {
    items: {
      abc123: { id: "abc123", source: "ai", name: "Chicken rice", servings: 4, ingredients: [{ item: "Chicken breast, raw", amount: "2.2 lb", grams: 1000, kcal: 1200, protein: 225, carbs: 0, fat: 26 }, { item: "" }], steps: ["Cook it"], storage: { fridgeDays: 4, freezer: "", reheat: "Microwave" }, tips: [], createdAt: 1 },
      empty1: { id: "empty1", name: "No ingredients", servings: 1, ingredients: [] },
    },
    meta: { abc123: { fav: true }, "ex-chili": { batch: { remaining: 4, made: 6, cookedOn: "2026-12-17" }, cookedWeight: 2725 }, ghost: { fav: true } },
  },
  plan: { days: { Mon: { Lunch: { rid: "abc123", servings: 1.25 }, Dinner: { rid: "ex-chili", servings: 1 }, Snack: { rid: "ghost", servings: 1 } } }, pantry: { "olive oil": true, salt: false }, dayType: { Sat: "rest" } },
  log: { days: { "2026-12-18": [{ id: "x", rid: "ex-chili", name: "Lean Turkey Chili", servings: 1, kcal: 432, p: 38.7, c: 36.5, f: 16.2, fromBatch: 1, slot: "Dinner" }] }, types: { "2026-12-18": "rest" } },
  prefs: { style: "high protein", allergies: "peanuts", dislikes: "", equipment: ["Oven", "Spaceship"] },
};

describe("parseLegacy", () => {
  const d = parseLegacy(old);
  if (typeof d === "string") throw new Error(d);

  it("reads targets, rest days and body stats", () => {
    expect(d.training).toEqual({ kcal: 2230, p: 185, c: 233, f: 62 });
    expect(d.rest?.kcal).toBe(2010);
    expect(d.restDaysOn).toBe(true);
    expect(d.body).toEqual({ heightCm: 177.8, age: 32, sex: "male", activity: "mod", goal: "cut" });
    expect(d.weighIns).toEqual([{ date: "2026-12-18", weightLb: 185 }]);
    expect(d.adaptSnoozeUntil).toBe("2026-12-30");
  });
  it("keeps recipes with ingredients and drops empty rows", () => {
    expect(d.recipes).toHaveLength(1);
    expect(d.recipes[0]!.data.ingredients).toHaveLength(1);
    expect(d.recipes[0]!.data.steps[0]!.text).toBe("Cook it");
  });
  it("links plan, meta and log to imported recipes or examples, and drops unknown ones", () => {
    expect(d.plan.map((p) => p.recipeKey)).toEqual(["abc123", "ex-chili"]);
    expect(d.meta.map((m) => m.recipeKey).sort()).toEqual(["abc123", "ex-chili"]);
    expect(d.meta.find((m) => m.recipeKey === "ex-chili")?.batch).toEqual({ remaining: 4, made: 6, cookedOn: "2026-12-17" });
    expect(d.log[0]).toMatchObject({ recipeKey: "ex-chili", kcal: 432, protein: 38.7, fromBatch: 1, slot: "Dinner" });
    expect(d.dayOverrides).toEqual([{ date: "2026-12-18", type: "rest" }]);
    expect(d.weekdayTypes).toEqual([{ weekday: "Sat", type: "rest" }]);
    expect(d.pantry).toEqual(["olive oil"]);
  });
  it("keeps only known equipment", () => {
    expect(d.kitchen?.equipment).toEqual(["Oven"]);
  });
  it("summarizes", () => {
    expect(legacySummary(d)).toContain("1 recipe");
    expect(legacySummary(d)).toContain("1 logged item on 1 day");
  });
  it("rejects things that aren't the old data", () => {
    expect(typeof parseLegacy([1, 2])).toBe("string");
    expect(typeof parseLegacy({ hello: 1 })).toBe("string");
    expect(typeof parseLegacy({ data: { prefs: {} } })).toBe("object");
  });
});
