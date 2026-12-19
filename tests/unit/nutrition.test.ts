import { describe, expect, it } from "vitest";
import { EXAMPLES } from "@/lib/examples";
import { macroMismatch, normIngredient, perServing, quickAddKcal, scaleIngredient, servingGrams, sumMacros, totals } from "@/lib/nutrition";

const chili = EXAMPLES.find((e) => e.id === "ex-chili")!;

describe("recipe totals", () => {
  it("sums every ingredient for the batch", () => {
    const t = totals(chili);
    expect(t.kcal).toBe(1350 + 610 + 256 + 80 + 78 + 133 + 85);
    expect(t.p).toBeCloseTo(168 + 42 + 13 + 2 + 3 + 0 + 4);
    expect(t.g).toBe(900 + 480 + 800 + 200 + 300 + 15 + 30);
  });
  it("divides by servings for one serving", () => {
    const ps = perServing(chili);
    expect(ps.kcal).toBeCloseTo(2592 / 6);
    expect(ps.p).toBeCloseTo(232 / 6);
  });
  it("treats servings below 1 as 1", () => {
    expect(perServing({ ...chili, servings: 0 }).kcal).toBe(2592);
  });
});

describe("serving grams", () => {
  it("uses cooked weight when saved", () => {
    expect(servingGrams(chili, 2400)).toEqual({ g: 400, cooked: true });
  });
  it("falls back to raw weight", () => {
    expect(servingGrams(chili, null)).toEqual({ g: 2725 / 6, cooked: false });
  });
});

describe("4/4/9 check", () => {
  it("flags a mismatch over 12%", () => {
    expect(macroMismatch({ kcal: 1000, p: 10, c: 10, f: 10 })).toBe(true);
  });
  it("accepts consistent numbers", () => {
    expect(macroMismatch({ kcal: 400, p: 25, c: 50, f: 11 })).toBe(false);
  });
  it("ignores zero calories", () => {
    expect(macroMismatch({ kcal: 0, p: 5, c: 0, f: 0 })).toBe(false);
  });
});

describe("editing grams", () => {
  it("scales kcal and macros by new ÷ original grams", () => {
    const base = normIngredient({ item: "Rice", grams: 375, kcal: 1369, protein: 26.6, carbs: 300, fat: 2.5 });
    const s = scaleIngredient(base, 750);
    expect(s).toMatchObject({ grams: 750, kcal: 2738, protein: 53.2, carbs: 600, fat: 5 });
  });
  it("leaves macros alone when the original weight was 0", () => {
    const base = normIngredient({ item: "Salt", grams: 0, kcal: 0 });
    expect(scaleIngredient(base, 5).kcal).toBe(0);
  });
});

describe("helpers", () => {
  it("quick add computes 4/4/9 when kcal is blank", () => {
    expect(quickAddKcal(0, 30, 4, 2)).toBe(154);
    expect(quickAddKcal(160, 30, 4, 2)).toBe(160);
  });
  it("normalizes and caps strings", () => {
    const n = normIngredient({ item: "x".repeat(200), amount: "y".repeat(80), grams: 10.26, kcal: 99.6 });
    expect(n.item).toHaveLength(120);
    expect(n.amount).toHaveLength(40);
    expect(n.kcal).toBe(100);
    expect(n.grams).toBe(10.3);
  });
  it("sums log entries", () => {
    expect(sumMacros([{ kcal: 100, p: 1, c: 2, f: 3 }, { kcal: 50, p: 1, c: 1, f: 1 }])).toEqual({ kcal: 150, p: 2, c: 3, f: 4 });
  });
});
