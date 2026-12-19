export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const SLOTS = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;
export const EQUIPMENT = ["Oven", "Stovetop", "Air fryer", "Instant Pot", "Slow cooker", "Grill", "Rice cooker", "Microwave"] as const;

export type Weekday = (typeof DAYS)[number];
export type Slot = (typeof SLOTS)[number];
export type DayType = "training" | "rest";
export type RecipeSource = "example" | "ai" | "import" | "copy" | "manual";
export type SourceType = "estimate" | "usda" | "label";

/** kcal plus grams of protein, carbs and fat. */
export interface Macros {
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export interface IngredientData {
  item: string;
  amount: string;
  /** Raw/dry weight for the whole batch. */
  grams: number;
  /** kcal and macros for the full batch amount. */
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  edited?: boolean;
  sourceType?: SourceType;
  fdcId?: string | null;
}

export interface StepData {
  title: string;
  text: string;
  minutes: number;
}

export interface StorageData {
  fridgeDays: number;
  freezer: string;
  reheat: string;
}

export interface RecipeData {
  id: string;
  source: RecipeSource;
  name: string;
  servings: number;
  prepMinutes: number;
  cookMinutes: number;
  equipment: string[];
  ingredients: IngredientData[];
  steps: StepData[];
  storage: StorageData | null;
  tips: string[];
  createdAt?: string;
}

export interface RecipeMeta {
  favorite: boolean;
  cookedWeightG: number | null;
  batchRemaining: number | null;
  batchMade: number | null;
  batchCookedOn: string | null;
}

export interface PlanSlotData {
  weekday: Weekday;
  slot: Slot;
  recipeId: string;
  servings: number;
}

export interface LogEntryData extends Macros {
  id: string;
  date: string;
  name: string;
  recipeId: string | null;
  servings: number | null;
  grams: number | null;
  slot: Slot | null;
  fromBatch: number | null;
  createdAt: string;
}

export interface WeighInData {
  date: string;
  weightLb: number;
}

export interface TargetSet {
  training: Macros;
  rest: Macros | null;
  restDaysOn: boolean;
}

export type Goal = "cut" | "maint" | "gain";
export type Activity = "sed" | "light" | "mod" | "high" | "athlete";
export type Sex = "male" | "female";

export const emptyMeta = (): RecipeMeta => ({ favorite: false, cookedWeightG: null, batchRemaining: null, batchMade: null, batchCookedOn: null });
