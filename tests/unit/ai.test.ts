import { describe, expect, it } from "vitest";
import { extractJson } from "@/lib/ai-parse";
import { aiImportSchema, aiRebalanceSchema, aiRecipeSchema, aiSnacksSchema, aiTimelineSchema, rebalanceRequestSchema } from "@/lib/schemas";
import { kitchenLine, recipePrompt } from "@/lib/prompts";

describe("tolerant JSON parsing", () => {
  it("reads a plain reply", () => expect(extractJson('{"a":1}')).toEqual({ a: 1 }));
  it("reads a fenced block", () => expect(extractJson('Here you go:\n```json\n{"a":2}\n```')).toEqual({ a: 2 }));
  it("reads JSON wrapped in prose", () => expect(extractJson('Sure! [{"a":3}] Enjoy.')).toEqual([{ a: 3 }]));
  it("throws on no JSON", () => expect(() => extractJson("no json here")).toThrow());
});

describe("AI output validation", () => {
  it("coerces numbers, drops empty rows and caps strings", () => {
    const r = aiRecipeSchema.parse({
      name: "N".repeat(200),
      servings: "5",
      ingredients: [
        { item: "Chicken", amount: "2 lb", grams: "900 g", kcal: "1,080", protein: 200, carbs: 0, fat: 20 },
        { item: "", grams: 10 },
        { name: "Rice", grams: 300 },
      ],
      steps: ["Cook it.", { title: "Portion", text: "Split", minutes: "5" }],
    });
    expect(r.name).toHaveLength(120);
    expect(r.servings).toBe(5);
    expect(r.ingredients).toHaveLength(2);
    expect(r.ingredients[0]).toMatchObject({ grams: 900, kcal: 1080 });
    expect(r.ingredients[1].item).toBe("Rice");
    expect(r.steps[1]).toEqual({ title: "Portion", text: "Split", minutes: 5 });
    expect(r.storage).toBeNull();
  });
  it("rejects a recipe with no ingredients", () => {
    expect(aiRecipeSchema.safeParse({ name: "x", ingredients: [] }).success).toBe(false);
  });
  it("keeps only valid schedule rows on import", () => {
    const out = aiImportSchema.parse({
      recipes: [{ key: "r1", name: "Bowls", servings: 5, ingredients: [{ item: "Rice", grams: 100, kcal: 360 }] }],
      schedule: [
        { day: "Monday", slot: "lunch", recipe: "r1", servings: 1 },
        { day: "Funday", slot: "Lunch", recipe: "r1" },
        { day: "Tue", slot: "Brunch", recipe: "r1" },
      ],
    });
    expect(out.recipes[0].key).toBe("r1");
    expect(out.schedule).toEqual([{ day: "Mon", slot: "Lunch", recipe: "r1", servings: 1 }]);
  });
  it("accepts snacks as an array or an object", () => {
    expect(aiSnacksSchema.parse([{ name: "Yogurt", kcal: 150, protein: 20, carbs: 9, fat: 0 }])).toHaveLength(1);
    expect(aiSnacksSchema.parse({ snacks: [{ name: "A", kcal: 1 }, { name: "B", kcal: 1 }, { name: "C", kcal: 1 }, { name: "D", kcal: 1 }] })).toHaveLength(3);
  });
  it("sorts timeline tasks and normalizes kind", () => {
    const t = aiTimelineSchema.parse({ tasks: [{ start: 30, task: "B", kind: "passive" }, { start: 0, task: "A", kind: "weird" }] });
    expect(t.tasks.map((x: { task: string }) => x.task)).toEqual(["A", "B"]);
    expect(t.tasks[0].kind).toBe("active");
  });
  it("needs rebalance ingredients", () => {
    expect(aiRebalanceSchema.safeParse({ ingredients: [], note: "x" }).success).toBe(false);
  });
  it("needs a protein or kcal goal to rebalance", () => {
    expect(rebalanceRequestSchema.safeParse({ recipeId: "r1" }).success).toBe(false);
    expect(rebalanceRequestSchema.safeParse({ recipeId: "r1", protein: 40 }).success).toBe(true);
  });
});

describe("prompts", () => {
  it("adds the kitchen profile with allergies", () => {
    const line = kitchenLine({ style: "High protein", allergies: "Peanuts", dislikes: "", equipment: ["Oven"] });
    expect(line).toContain("ALLERGIES, never include: Peanuts");
    expect(line).toContain("Equipment available: Oven (only use these)");
    expect(kitchenLine({ style: "", allergies: "", dislikes: "", equipment: [] })).toBe("");
  });
  it("keeps the macro rules and the JSON shape", () => {
    const p = recipePrompt("Chili", 6, "", 40, null);
    expect(p).toContain("Target: about 40 g protein per serving.");
    expect(p).toContain("FULL amount in the batch");
    expect(p).toContain('"servings":6');
  });
});
