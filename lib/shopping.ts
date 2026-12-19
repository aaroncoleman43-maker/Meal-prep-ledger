import { num } from "./format";
import type { RecipeData } from "./types";

export const AISLE_ORDER = [
  "Meat & seafood",
  "Produce",
  "Dairy & eggs",
  "Frozen",
  "Canned & jarred",
  "Grains, pasta & bread",
  "Oils, sauces & condiments",
  "Spices & baking",
  "Supplements & other",
  "Other",
] as const;
export type Aisle = (typeof AISLE_ORDER)[number];

/** Checked in this order after "Frozen". Order matters (see BUILD_LOG lesson 7). */
const AISLES: [Aisle, RegExp][] = [
  ["Meat & seafood", /chicken|beef|turkey|pork|steak|salmon|tuna|shrimp|fish|cod|tilapia|sausage|bacon|ham\b|lamb|ground/],
  ["Canned & jarred", /canned|\bcan\b|crushed|tomato paste|tomato sauce|broth|stock|salsa/],
  ["Spices & baking", /seasoning|spice|\bsalt\b|black pepper|cumin|paprika|chili powder|oregano|cinnamon|garlic powder|onion powder|baking|vanilla/],
  ["Dairy & eggs", /egg|milk|yogurt|cheese|butter(?! *\()|cream|cottage|kefir/],
  ["Produce", /onion|pepper|garlic|tomato|lettuce|spinach|kale|broccoli|carrot|potato|zucchini|cucumber|avocado|lime|lemon|banana|apple|berr|cilantro|parsley|basil|ginger|asparagus|cauliflower|mushroom|squash|celery|cabbage|pico|scallion|green bean/],
  ["Grains, pasta & bread", /rice|oat|quinoa|pasta|noodle|bread|tortilla|wrap|bagel|couscous|flour|cereal/],
  ["Oils, sauces & condiments", /oil|sauce|vinegar|honey|syrup|mayo|mustard|ketchup|dressing|soy|sriracha|peanut butter|almond butter/],
  ["Supplements & other", /protein powder|whey|chia|seed|nut|almond|walnut|beans/],
];

export function aisleOf(name: string): Aisle {
  const n = name.toLowerCase();
  if (/frozen/.test(n)) return "Frozen";
  for (const [a, re] of AISLES) if (re.test(n)) return a;
  return "Other";
}

/** Round up to a common store package. */
export function buyHint(name: string, g: number, aisle: Aisle, amount = ""): string {
  const n = name.toLowerCase();
  if (g <= 0 || /to taste/.test(n) || /to taste/i.test(amount)) return "on hand";
  if (/canned|\bcan\b/.test(n) && !/crushed|28/.test(n)) {
    const c = Math.ceil(g / 240);
    return `${c} can${c > 1 ? "s" : ""} (15 oz)`;
  }
  if (/crushed tomato/.test(n)) return g > 800 ? `${Math.ceil(g / 800)} × 28 oz cans` : "1 × 28 oz can";
  if (/\beggs?\b/.test(n) && !/white/.test(n)) return `${Math.ceil(g / 50)} eggs`;
  if (/milk|broth|stock|juice/.test(n)) {
    const q = Math.ceil(g / 946);
    return g < 480 ? "1 pint" : `${q} qt carton${q > 1 ? "s" : ""}`;
  }
  if (aisle === "Meat & seafood") return `${(Math.ceil((g / 453.6) * 2) / 2).toFixed(1)} lb`;
  if (aisle === "Spices & baking" || (aisle === "Oils, sauces & condiments" && g < 120)) return "check pantry";
  if (g >= 454) return `${(Math.ceil((g / 453.6) * 4) / 4).toFixed(2).replace(/0$/, "")} lb`;
  return `${Math.ceil(g / 28.35)} oz`;
}

export const pantryKey = (name: string) => name.trim().toLowerCase();

export interface ShopItem {
  key: string;
  name: string;
  g: number;
  aisle: Aisle;
  buy: string;
  have: boolean;
}

export interface ShopSlot {
  recipe: Pick<RecipeData, "ingredients" | "servings">;
  servings: number;
}

/** Merge ingredient grams across the plan (scaled by slot servings ÷ recipe servings). */
export function shopList(slots: ShopSlot[], pantry: Set<string>): { items: ShopItem[]; meals: number } {
  const map = new Map<string, { key: string; name: string; g: number; toTaste: boolean }>();
  for (const s of slots) {
    const ratio = num(s.servings) / Math.max(1, s.recipe.servings);
    for (const i of s.recipe.ingredients) {
      const key = pantryKey(i.item);
      const cur = map.get(key) ?? { key, name: i.item, g: 0, toTaste: false };
      cur.g += num(i.grams) * ratio;
      if (/to taste/i.test(i.amount)) cur.toTaste = true;
      map.set(key, cur);
    }
  }
  const items: ShopItem[] = [...map.values()].map(({ toTaste, ...i }) => {
    const aisle = aisleOf(i.name);
    return { ...i, aisle, buy: buyHint(i.name, i.g, aisle, toTaste ? "to taste" : ""), have: pantry.has(i.key) };
  });
  items.sort((a, b) => AISLE_ORDER.indexOf(a.aisle) - AISLE_ORDER.indexOf(b.aisle) || a.name.localeCompare(b.name));
  return { items, meals: slots.length };
}

export function groupByAisle(items: ShopItem[]): [Aisle, ShopItem[]][] {
  const groups = new Map<Aisle, ShopItem[]>();
  for (const i of items) groups.set(i.aisle, [...(groups.get(i.aisle) ?? []), i]);
  return [...groups.entries()];
}

/** Text for "Copy list": checked items left out. */
export function shopCopyText(items: ShopItem[]): string {
  return groupByAisle(items.filter((i) => !i.have))
    .map(([a, l]) => `${a.toUpperCase()}\n${l.map((i) => `☐ ${i.name} — ${i.buy}`).join("\n")}`)
    .join("\n\n");
}
