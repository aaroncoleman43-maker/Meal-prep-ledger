import { describe, expect, it } from "vitest";
import { EXAMPLES } from "@/lib/examples";
import { aisleOf, buyHint, shopCopyText, shopList } from "@/lib/shopping";

describe("aisle rules", () => {
  it.each([
    ["Crushed tomatoes", "Canned & jarred"],
    ["Garlic, chili powder, cumin", "Spices & baking"],
    ["Bell peppers", "Produce"],
    ["Corn, frozen", "Frozen"],
    ["Black beans, canned, drained", "Canned & jarred"],
    ["Ground turkey 93% lean, raw", "Meat & seafood"],
    ["Nonfat Greek yogurt", "Dairy & eggs"],
    ["Whey protein powder", "Supplements & other"],
    ["White rice, dry", "Grains, pasta & bread"],
    ["Olive oil", "Oils, sauces & condiments"],
    ["Lime, cilantro, taco seasoning", "Spices & baking"],
    ["Mystery item", "Other"],
  ])("%s → %s", (name, aisle) => expect(aisleOf(name)).toBe(aisle));
});

describe("package rounding", () => {
  it.each([
    ["Salt", 0, "on hand"],
    ["Black beans, canned, drained", 480, "2 cans (15 oz)"],
    ["Black beans, canned, drained", 500, "3 cans (15 oz)"],
    ["Crushed tomatoes", 800, "1 × 28 oz can"],
    ["Crushed tomatoes", 1600, "2 × 28 oz cans"],
    ["Large eggs", 120, "3 eggs"],
    ["Egg whites", 500, "1.25 lb"],
    ["Unsweetened almond milk", 400, "1 pint"],
    ["Unsweetened almond milk", 1200, "2 qt cartons"],
    ["Chicken breast, raw", 1000, "2.5 lb"],
    ["Cumin", 10, "check pantry"],
    ["Olive oil", 30, "check pantry"],
    ["Olive oil", 200, "8 oz"],
    ["White rice, dry", 750, "1.75 lb"],
    ["Rolled oats", 250, "9 oz"],
  ])("%s %d g → %s", (name, g, hint) => expect(buyHint(name, g, aisleOf(name))).toBe(hint));
  it("treats a 'to taste' amount as on hand", () => {
    expect(buyHint("Lime, cilantro, taco seasoning", 40, "Spices & baking", "to taste")).toBe("on hand");
  });
});

describe("shopping list", () => {
  const chili = EXAMPLES.find((e) => e.id === "ex-chili")!;
  const bowls = EXAMPLES.find((e) => e.id === "ex-burrito")!;
  it("scales by slot servings ÷ recipe servings and merges by name", () => {
    const { items, meals } = shopList([{ recipe: chili, servings: 3 }, { recipe: bowls, servings: 5 }], new Set());
    expect(meals).toBe(2);
    const oil = items.find((i) => i.key === "olive oil")!;
    expect(oil.g).toBeCloseTo(15 * 0.5 + 15);
    expect(items.find((i) => i.key === "crushed tomatoes")!.g).toBeCloseTo(400);
  });
  it("sorts by display aisle order and leaves checked items out of the copy", () => {
    const { items } = shopList([{ recipe: chili, servings: 6 }], new Set(["olive oil"]));
    expect(items[0]!.aisle).toBe("Meat & seafood");
    expect(items.find((i) => i.key === "olive oil")!.have).toBe(true);
    const text = shopCopyText(items);
    expect(text).toMatch(/^MEAT & SEAFOOD\n☐ Ground turkey 93% lean, raw — 2.0 lb/);
    expect(text).not.toMatch(/Olive oil/);
    expect(items.find((i) => i.key === "garlic, chili powder, cumin")!.buy).toBe("on hand");
    expect(text).toMatch(/CANNED & JARRED\n☐ Crushed tomatoes — 1 × 28 oz can/);
  });
});
