import { expect, test } from "@playwright/test";
import { signIn, toast } from "./helpers";

// The Anthropic API is mocked (AI_MOCK=1): replies reuse the built-in example recipes.

test("meal builder breaks down a meal and saves it", async ({ page }) => {
  await signIn(page);
  await page.goto("/build");
  await page.getByLabel("What do you want to prep?").fill("Turkey taco bowls");
  await page.getByRole("button", { name: "Break it down" }).click();
  const detail = page.getByTestId("recipe-detail");
  await expect(detail.getByRole("heading", { name: "Turkey taco bowls" })).toBeVisible();
  await expect(detail).toContainText("Not saved");
  await detail.getByRole("button", { name: "Save to recipes" }).click();
  await toast(page, "Saved Turkey taco bowls");
  await page.goto("/recipes");
  await expect(page.getByTestId("recipe-grid")).toContainText("Turkey taco bowls");
});

test("meal builder can be stopped", async ({ page }) => {
  await signIn(page);
  await page.goto("/build");
  await page.getByLabel("What do you want to prep?").fill("SLOW stew");
  await page.getByRole("button", { name: "Break it down" }).click();
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("button", { name: "Break it down" })).toBeEnabled();
});

test("import a meal prep plan", async ({ page }) => {
  await signIn(page);
  await page.goto("/plan");
  const imp = page.getByTestId("import");
  await imp.locator("summary").click();
  await imp.getByLabel("Your plan").fill("Mon–Fri breakfast: oats. Mon/Wed/Fri dinner: chili.");
  await imp.getByRole("button", { name: "Import plan" }).click();
  await expect(imp.getByRole("status")).toContainText("Imported 2 recipes and filled 8 meal slots");
  await expect(page.getByTestId("plan-grid").locator('tr[data-day="Wed"]')).toContainText("kcal");
});
