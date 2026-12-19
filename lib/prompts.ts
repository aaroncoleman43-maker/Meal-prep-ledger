/**
 * Every AI prompt, ported word for word from the prototype (reference/prep-ledger.html).
 * Change wording here only on purpose: the JSON shapes are what lib/schemas.ts validates.
 */
import { r0, r1, r2 } from "./format";
import { perServing } from "./nutrition";
import type { IngredientData, Macros, RecipeData } from "./types";

export interface KitchenProfileData {
  style: string;
  allergies: string;
  dislikes: string;
  equipment: string[];
}

export function kitchenLine(p: KitchenProfileData | null | undefined): string {
  if (!p) return "";
  const parts: string[] = [];
  if (p.style) parts.push(`How they eat: ${p.style}`);
  if (p.allergies) parts.push(`ALLERGIES, never include: ${p.allergies}`);
  if (p.dislikes) parts.push(`Dislikes, avoid: ${p.dislikes}`);
  if (p.equipment.length) parts.push(`Equipment available: ${p.equipment.join(", ")} (only use these)`);
  return parts.length ? `Cook's kitchen profile:\n- ${parts.join("\n- ")}\n` : "";
}

export const MACRO_RULES = `Nutrition rules: estimate with typical USDA FoodData Central values. "grams" is the weight on a kitchen scale before cooking (raw or dry). kcal, protein, carbs and fat are for that ingredient's FULL amount in the batch, not per serving. Round kcal to whole numbers and macros to one decimal. Include cooking oil, sauces, and toppings because they carry calories.`;

const ING_SHAPE = `{"item":"Chicken breast, raw","amount":"2.2 lb","grams":1000,"kcal":1200,"protein":225,"carbs":0,"fat":26}`;

export function recipePrompt(meal: string, servings: number, notes: string, protein: number, kitchen: KitchenProfileData | null): string {
  return `You are a meal-prep chef and sports nutritionist. Break this meal down for one batch of meal prep.
Meal: ${meal}
Batch size: ${servings} servings
${protein ? `Target: about ${protein} g protein per serving.\n` : ""}Cook's notes: ${notes || "none"}
${kitchenLine(kitchen)}
${MACRO_RULES}
Cooking steps take the cook from raw ingredients to finished, portioned containers: preheating, temperatures in °F, times, doneness cues (for example chicken to 165°F internal), and how to split the batch evenly into ${servings} containers. Use 4–9 steps.

Reply with only JSON in this shape:
{"name":"Short recipe name","servings":${servings},"prepMinutes":15,"cookMinutes":30,"equipment":["Sheet pan"],"ingredients":[${ING_SHAPE}],"steps":[{"title":"Prep the chicken","text":"...","minutes":5}],"storage":{"fridgeDays":4,"freezer":"...","reheat":"..."},"tips":["..."]}`;
}

export function stepsPrompt(r: Pick<RecipeData, "name" | "servings" | "ingredients">, kitchen: KitchenProfileData | null): string {
  return `You are a meal-prep chef. Write cooking instructions for this batch recipe using exactly these ingredients and amounts.
Recipe: ${r.name}
Servings: ${r.servings}
Ingredients:
${r.ingredients.map((i) => `- ${i.item}: ${i.amount || ""} (${i.grams} g)`).join("\n")}
${kitchenLine(kitchen)}
Steps go from raw ingredients to portioned containers, with °F temperatures, times, doneness cues, and how to split the batch into ${r.servings} containers. Use 4–9 steps.
Reply with only JSON: {"prepMinutes":10,"cookMinutes":25,"equipment":["..."],"steps":[{"title":"...","text":"...","minutes":5}],"storage":{"fridgeDays":4,"freezer":"...","reheat":"..."},"tips":["..."]}`;
}

export const IMPORT_MAX_CHARS = 12000;

export function importPrompt(text: string, kitchen: KitchenProfileData | null): string {
  return `Below is a meal prep plan someone pasted. Extract each distinct meal as a batch recipe, and when it is eaten during the week.
${kitchenLine(kitchen)}
${MACRO_RULES}
If the plan gives no amounts, choose realistic amounts. Set each recipe's "servings" to the number of times it is scheduled in the week (at least 1), so the ingredients are the whole batch. If the plan lists its own macros, pick amounts that match them.
"day" must be one of Mon, Tue, Wed, Thu, Fri, Sat, Sun. "slot" must be one of Breakfast, Lunch, Dinner, Snack. "Weekdays" means Mon–Fri. If no day is given, schedule Mon–Fri. Leave "steps" as an empty array.

Reply with only JSON in this shape:
{"recipes":[{"key":"r1","name":"...","servings":5,"ingredients":[${ING_SHAPE}],"steps":[]}],"schedule":[{"day":"Mon","slot":"Lunch","recipe":"r1","servings":1}]}

PLAN:
"""
${text.slice(0, IMPORT_MAX_CHARS)}
"""`;
}

export function rebalancePrompt(r: Pick<RecipeData, "name" | "servings" | "ingredients">, protein: number, kcal: number, kitchen: KitchenProfileData | null): string {
  const ps = perServing(r);
  return `You are a sports nutritionist adjusting a batch meal-prep recipe. Keep it recognizably the same dish.
Recipe: ${r.name}, ${r.servings} servings. Currently per serving: ${r0(ps.kcal)} kcal, ${r1(ps.p)} g protein, ${r1(ps.c)} g carbs, ${r1(ps.f)} g fat.
Goal per serving: ${protein ? `${protein} g protein` : "same protein"}${kcal ? `, about ${kcal} kcal` : ", calories as close to the current number as possible"}.
Change ingredient amounts first (more lean protein, less starch or oil). You may swap or add at most 2 ingredients if amounts alone cannot get there.
${kitchenLine(kitchen)}
Current ingredients for the whole batch:
${r.ingredients.map((i: IngredientData) => `- ${i.item}: ${i.amount} (${i.grams} g) = ${i.kcal} kcal, P ${i.protein}, C ${i.carbs}, F ${i.fat}`).join("\n")}

${MACRO_RULES}
Reply with only JSON: {"ingredients":[${ING_SHAPE}],"note":"one sentence on what you changed"}`;
}

export interface TimelineBatch {
  recipe: Pick<RecipeData, "name" | "steps" | "ingredients">;
  mult: number;
  servings: number;
}

export function timelinePrompt(batches: TimelineBatch[], kitchen: KitchenProfileData | null): string {
  return `You are a meal-prep coach planning one efficient prep session in a home kitchen. Merge these recipes into a single timeline so passive time (oven, simmering, rice) overlaps with hands-on work. Scale amounts by each batch multiplier.
${kitchenLine(kitchen)}
${batches
  .map(
    (b) => `RECIPE: ${b.recipe.name} — make ${r2(b.mult)}× the batch (${r2(b.servings)} servings)
Steps: ${
      b.recipe.steps.length
        ? b.recipe.steps.map((s, i) => `${i + 1}. ${s.title ? s.title + ": " : ""}${s.text} (${s.minutes || 0} min)`).join(" ")
        : "No steps written; plan sensible ones from: " + b.recipe.ingredients.map((i) => i.item).join(", ")
    }`,
  )
  .join("\n\n")}

Start minute 0 with preheating and the longest passive items. Each task has a start minute from the beginning of the session, its duration in minutes, which recipe it belongs to (or "All"), and whether it is "active" (hands busy) or "passive". End with cooling, portioning into containers, and labeling. Keep task text short and specific, including °F temperatures and doneness cues.
Reply with only JSON: {"totalMinutes":120,"tasks":[{"start":0,"minutes":10,"recipe":"Lean Turkey Chili","task":"...","kind":"active"}],"tips":["..."]}`;
}

export function snackPrompt(rem: Macros, kitchen: KitchenProfileData | null): string {
  return `Suggest 3 simple snacks or mini-meals someone can eat tonight to finish their day close to their macro targets. Use common grocery foods, with real portion sizes.
Remaining today: ${r0(rem.kcal)} kcal, ${r0(rem.p)} g protein, ${r0(Math.max(0, rem.c))} g carbs, ${r0(Math.max(0, rem.f))} g fat. Don't exceed the calories; prioritize protein.
${kitchenLine(kitchen)}
Reply with only JSON: [{"name":"Greek yogurt with berries","portion":"1 cup yogurt + ½ cup berries","kcal":180,"protein":24,"carbs":20,"fat":1}]`;
}
