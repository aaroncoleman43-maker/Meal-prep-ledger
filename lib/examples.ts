/** Built-in example recipes, copied exactly from the prototype's EXAMPLES. Seeded with userId = null. */
import type { RecipeData } from "./types";

const ing = (item: string, amount: string, grams: number, kcal: number, protein: number, carbs: number, fat: number) => ({
  item, amount, grams, kcal, protein, carbs, fat, edited: false, sourceType: "estimate" as const, fdcId: null,
});

export const EXAMPLES: RecipeData[] = [
  {
    id: "ex-burrito", source: "example", name: "Chicken Burrito Bowls", servings: 5, prepMinutes: 15, cookMinutes: 30,
    equipment: ["Rice pot", "Large skillet", "5 meal prep containers"],
    ingredients: [
      ing("Chicken breast, raw", "2.2 lb", 1000, 1200, 225, 0, 26),
      ing("White rice, dry", "2 cups", 375, 1369, 26.6, 300, 2.5),
      ing("Black beans, canned, drained", "2 cans", 480, 547, 36, 98, 2),
      ing("Corn, frozen", "2 cups", 300, 264, 10, 56, 4),
      ing("Pico de gallo", "1 cup", 250, 90, 4, 18, 0.5),
      ing("Olive oil", "1 tbsp", 15, 133, 0, 0, 15),
      ing("Lime, cilantro, taco seasoning", "to taste", 40, 30, 1, 7, 0),
    ],
    steps: [
      { title: "Start the rice", text: "Rinse rice until the water runs clear. Combine with 3 cups water and a pinch of salt, bring to a boil, cover, and simmer on low 15 minutes. Rest 5 minutes covered, then fluff with lime juice and chopped cilantro.", minutes: 20 },
      { title: "Season the chicken", text: "Pat chicken dry and slice into even 1-inch strips. Toss with taco seasoning and half the oil.", minutes: 5 },
      { title: "Cook the chicken", text: "Heat a skillet over medium-high with the rest of the oil. Cook chicken in two batches, 5–6 minutes per batch, turning once, until it reads 165°F inside. Rest 5 minutes, then dice.", minutes: 15 },
      { title: "Warm beans and corn", text: "In the same pan, cook drained beans and frozen corn 4–5 minutes until hot and lightly charred.", minutes: 5 },
      { title: "Portion", text: "Divide rice, chicken, and bean-corn mix evenly across 5 containers (weigh the total batch and divide by 5 for accuracy). Pack pico in small cups so it stays fresh.", minutes: 5 },
    ],
    storage: { fridgeDays: 4, freezer: "Freeze up to 2 months without the pico", reheat: "Microwave 2–2½ min with a splash of water, stir halfway" },
    tips: ["Chicken thighs work too: add about 15 g fat per serving."],
  },
  {
    id: "ex-oats", source: "example", name: "Overnight Protein Oats", servings: 5, prepMinutes: 10, cookMinutes: 0,
    equipment: ["5 jars or containers"],
    ingredients: [
      ing("Rolled oats", "2½ cups", 250, 948, 33, 169, 16),
      ing("Nonfat Greek yogurt", "2 cups", 500, 295, 51, 18, 2),
      ing("Whey protein powder", "5 scoops", 150, 600, 120, 15, 7.5),
      ing("Unsweetened almond milk", "2½ cups", 600, 90, 3.5, 2, 6.5),
      ing("Chia seeds", "5 tbsp", 50, 243, 8, 21, 15.5),
      ing("Blueberries, frozen", "2⅔ cups", 400, 204, 1.7, 49, 2),
    ],
    steps: [
      { title: "Mix the base", text: "In a large bowl, whisk almond milk and protein powder until smooth, then stir in yogurt.", minutes: 3 },
      { title: "Add oats and chia", text: "Stir in oats and chia seeds until no dry pockets remain.", minutes: 2 },
      { title: "Portion and top", text: "Divide evenly into 5 jars and top each with about 80 g blueberries.", minutes: 5 },
      { title: "Chill", text: "Refrigerate at least 6 hours or overnight. Stir before eating.", minutes: 0 },
    ],
    storage: { fridgeDays: 5, freezer: "Not recommended", reheat: "Eat cold, or microwave 60–90 sec" },
    tips: ["Add 1 tbsp peanut butter for about +95 kcal and 8 g fat."],
  },
  {
    id: "ex-chili", source: "example", name: "Lean Turkey Chili", servings: 6, prepMinutes: 15, cookMinutes: 40,
    equipment: ["Dutch oven or large pot", "6 containers"],
    ingredients: [
      ing("Ground turkey 93% lean, raw", "2 lb", 900, 1350, 168, 0, 75),
      ing("Kidney beans, canned, drained", "2 cans", 480, 610, 42, 109, 2.4),
      ing("Crushed tomatoes", "28 oz can", 800, 256, 13, 58, 2),
      ing("Yellow onion", "1 large", 200, 80, 2, 19, 0),
      ing("Bell peppers", "2", 300, 78, 3, 18, 1),
      ing("Olive oil", "1 tbsp", 15, 133, 0, 0, 15),
      ing("Garlic, chili powder, cumin", "to taste", 30, 85, 4, 15, 2),
    ],
    steps: [
      { title: "Soften the vegetables", text: "Heat oil in a pot over medium. Cook diced onion and peppers 6–7 minutes until soft; add minced garlic for the last minute.", minutes: 8 },
      { title: "Brown the turkey", text: "Raise heat to medium-high, add turkey and break it up. Cook 7–8 minutes until no pink remains (165°F). Stir in spices for 1 minute.", minutes: 9 },
      { title: "Simmer", text: "Add crushed tomatoes, beans, and 1 cup water. Bring to a simmer, then cook uncovered 25 minutes, stirring occasionally, until thick.", minutes: 25 },
      { title: "Cool and portion", text: "Season to taste. Cool 15 minutes, then ladle evenly into 6 containers (about 2 cups each).", minutes: 5 },
    ],
    storage: { fridgeDays: 4, freezer: "Freezes well up to 3 months", reheat: "Microwave 2½–3 min, stirring halfway" },
    tips: ["Top with nonfat Greek yogurt instead of sour cream for extra protein."],
  },
];

export const EXAMPLE_IDS = EXAMPLES.map((e) => e.id);
export const AUTOFILL_DEFAULTS = { Breakfast: "ex-oats", Lunch: "ex-burrito", Dinner: "ex-chili", Snack: "" } as const;
