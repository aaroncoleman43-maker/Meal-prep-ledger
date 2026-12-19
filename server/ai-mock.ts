import "server-only";
/**
 * Canned replies used when AI_MOCK=1 (tests and offline development). Every number here is taken
 * from the built-in examples, which came from the prototype; nothing is made up.
 * Put "SLOW" in a request to get a 20-second reply (to test Stop), or "GARBLED" to get invalid JSON.
 */
import { EXAMPLES } from "@/lib/examples";
import type { AiRoute } from "./anthropic";

const ex = (id: string) => EXAMPLES.find((e) => e.id === id)!;
const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(t); reject(Object.assign(new Error("aborted"), { name: "AbortError" })); }, { once: true });
  });

export async function mockReply(route: AiRoute, prompt: string, signal: AbortSignal): Promise<string> {
  await sleep(/SLOW/.test(prompt) ? 20_000 : 250, signal);
  if (/GARBLED/.test(prompt)) return "Sorry, here is not JSON.";
  switch (route) {
    case "recipe": {
      const meal = prompt.match(/^Meal: (.*)$/m)?.[1] ?? "Meal";
      const b = ex("ex-burrito");
      return "```json\n" + JSON.stringify({ ...b, name: meal.slice(0, 60) }) + "\n```";
    }
    case "steps": {
      const b = ex("ex-chili");
      return JSON.stringify({ prepMinutes: b.prepMinutes, cookMinutes: b.cookMinutes, equipment: b.equipment, steps: b.steps, storage: b.storage, tips: b.tips });
    }
    case "import": {
      const oats = ex("ex-oats"), chili = ex("ex-chili");
      return JSON.stringify({
        recipes: [
          { key: "r1", name: "Imported oats", servings: 5, ingredients: oats.ingredients, steps: [] },
          { key: "r2", name: "Imported chili", servings: 3, ingredients: chili.ingredients.map((i) => ({ ...i, grams: i.grams / 2, kcal: i.kcal / 2, protein: i.protein / 2, carbs: i.carbs / 2, fat: i.fat / 2 })), steps: [] },
        ],
        schedule: [
          ...["Mon", "Tue", "Wed", "Thu", "Fri"].map((day) => ({ day, slot: "Breakfast", recipe: "r1", servings: 1 })),
          ...["Mon", "Wed", "Fri"].map((day) => ({ day, slot: "Dinner", recipe: "r2", servings: 1 })),
        ],
      });
    }
    case "rebalance": {
      // Swap in the chili's turkey row for half the rice: a real-looking change made only of example rows.
      const b = ex("ex-burrito");
      const rows = b.ingredients.map((i) => (i.item.startsWith("White rice") ? { ...i, amount: "1 cup", grams: i.grams / 2, kcal: Math.round(i.kcal / 2), protein: i.protein / 2, carbs: i.carbs / 2, fat: i.fat / 2 } : i));
      return JSON.stringify({ ingredients: rows, note: "Halved the rice to cut calories while keeping the protein." });
    }
    case "timeline": {
      const tasks = [
        { start: 0, minutes: 10, recipe: "All", task: "Clear counters, set out containers and a scale.", kind: "active" },
        ...ex("ex-chili").steps.map((s, i) => ({ start: 10 + i * 10, minutes: s.minutes, recipe: "Lean Turkey Chili", task: s.text, kind: i === 2 ? "passive" : "active" })),
        { start: 60, minutes: 15, recipe: "All", task: "Cool, portion into containers by weight, and label.", kind: "active" },
      ];
      return JSON.stringify({ totalMinutes: 75, tasks, tips: ["Start the slowest item first."] });
    }
    case "snacks": {
      const rows = [ex("ex-oats").ingredients[1]!, ex("ex-oats").ingredients[2]!, ex("ex-oats").ingredients[5]!];
      const scoops = [5, 5, 5];
      return JSON.stringify(rows.map((r, i) => ({ name: r.item, portion: `1/${scoops[i]} of ${r.amount}`, kcal: Math.round(r.kcal / 5), protein: r.protein / 5, carbs: r.carbs / 5, fat: r.fat / 5 })));
    }
  }
}
