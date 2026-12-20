import { expect, test } from "@playwright/test";
import { signIn, toast, todayWeekday } from "./helpers";

test("log my whole plan", async ({ page }) => {
  await signIn(page);
  await page.goto("/plan");
  const wd = todayWeekday();
  const grid = page.getByTestId("plan-grid");
  await grid.getByLabel(`${wd} Lunch`, { exact: true }).selectOption("ex-burrito");
  await expect(grid.locator(`tr[data-day="${wd}"]`)).toContainText("727 kcal");
  await grid.getByLabel(`${wd} Dinner`, { exact: true }).selectOption("ex-chili");
  await expect(grid.locator(`tr[data-day="${wd}"]`)).toContainText("432 kcal");

  await page.goto("/today");
  const planned = page.getByTestId("planned");
  await expect(planned).toContainText("Chicken Burrito Bowls");
  await planned.getByRole("button", { name: "Log my whole plan" }).click();
  await toast(page, "Logged 2 planned meals");
  await expect(planned.getByText("logged")).toHaveCount(2);
  await expect(page.getByTestId("kcal-eaten")).toContainText("1,159");
});

test("auto-fill the week", async ({ page }) => {
  await signIn(page);
  await page.goto("/plan");
  const af = page.getByTestId("autofill");
  await af.locator("summary").click();
  await expect(af.getByLabel("Breakfast", { exact: true })).toHaveValue("ex-oats");
  await af.getByRole("button", { name: "Fill the week" }).click();
  await expect(af.getByRole("status")).toContainText(/Filled 7 days\. Days land within \d+\.\d% of calorie targets/);
  const grid = page.getByTestId("plan-grid");
  for (const w of ["Mon", "Sun"]) {
    await expect(grid.getByLabel(`${w} Breakfast`, { exact: true })).toHaveValue("ex-oats");
    await expect(grid.getByLabel(`${w} Lunch`, { exact: true })).toHaveValue("ex-burrito");
    await expect(grid.getByLabel(`${w} Dinner`, { exact: true })).toHaveValue("ex-chili");
    await expect(grid.getByLabel(`${w} Snack`, { exact: true })).toHaveValue("");
  }
});

test("shopping list and pantry", async ({ page }) => {
  await signIn(page);
  await page.goto("/plan");
  const grid = page.getByTestId("plan-grid");
  await grid.getByLabel("Mon Dinner", { exact: true }).selectOption("ex-chili");
  const shop = page.getByTestId("shopping");
  await expect(shop.locator('[data-aisle="Canned & jarred"]')).toContainText("Crushed tomatoes");
  await expect(shop.locator('[data-aisle="Spices & baking"]')).toContainText("Garlic, chili powder, cumin");
  await expect(shop.locator('[data-aisle="Produce"]')).toContainText("Bell peppers");

  const oil = shop.getByLabel("Already have Olive oil");
  await oil.check();
  await expect(shop.locator("li.have")).toContainText("Olive oil");
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByTestId("shopping").getByLabel("Already have Olive oil")).toBeChecked();
});

test("edit ingredients on a copy of an example", async ({ page }) => {
  await signIn(page);
  await page.goto("/recipes/ex-chili");
  await page.getByRole("button", { name: "Save a copy to edit" }).click();
  await page.waitForURL(/\/recipes\/(?!ex-)[^/?]+/);
  const detail = page.getByTestId("recipe-detail");
  await expect(detail.getByRole("heading", { name: "Lean Turkey Chili (my version)" })).toBeVisible();
  // Halving the turkey (900 g → 450 g) halves its row: 1,350 → 675 kcal.
  await detail.getByLabel("grams 1", { exact: true }).fill("450");
  await expect(detail.getByLabel("kcal 1", { exact: true })).toHaveValue("675");
  await detail.getByRole("button", { name: "Save changes" }).click();
  await toast(page, "Ingredients updated");
  const table = detail.getByTestId("ingredients");
  await expect(table.locator("tr").nth(1)).toContainText("edited");
  await expect(table.locator("tr").nth(1)).toContainText("675");
});
