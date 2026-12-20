import { expect, test } from "@playwright/test";
import { devUserId, signIn, sql, toast, todayKey } from "./helpers";

// Expected numbers are the built-in Lean Turkey Chili example: 2,592 kcal for 6 servings = 432 kcal/serving.

test("log a recipe", async ({ page }) => {
  await signIn(page);
  const log = page.getByTestId("log-meal");
  await log.getByLabel("Recipe").selectOption("ex-chili");
  await log.getByRole("button", { name: "Log it" }).click();
  await toast(page, "Logged Lean Turkey Chili");
  await expect(page.getByTestId("eaten-list")).toContainText("Lean Turkey Chili");
  await expect(page.getByTestId("kcal-eaten")).toContainText("432");
});

test("log by grams with a cooked weight", async ({ page }) => {
  await signIn(page);
  await page.goto("/recipes/ex-chili");
  await page.getByLabel("Grams").fill("2400");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await toast(page, "Cooked weight saved");
  await expect(page.getByText("1 serving = 400 g cooked").first()).toBeVisible();

  await page.goto("/today");
  const log = page.getByTestId("log-meal");
  await log.getByLabel("Recipe").selectOption("ex-chili");
  await log.getByLabel("Amount in").selectOption("g");
  await expect(log.locator("#t-amt")).toHaveValue("400");
  await expect(log.getByTestId("amt-hint")).toContainText("400 g cooked");
  await log.locator("#t-amt").fill("200");
  await log.getByRole("button", { name: "Log it" }).click();
  await toast(page, "Logged Lean Turkey Chili");
  await expect(page.getByTestId("eaten-list")).toContainText("200 g");
  await expect(page.getByTestId("eaten-list")).toContainText("216 kcal");
});

test("copy yesterday", async ({ page }) => {
  const email = await signIn(page);
  await sql(
    `INSERT INTO "LogEntry"(id,"userId",date,name,"recipeId",servings,kcal,protein,carbs,fat) VALUES ($1,$2,$3,'Lean Turkey Chili','ex-chili',1,432,38.7,36.5,16.2)`,
    ["e2e_" + Date.now() + Math.random().toString(36).slice(2, 6), devUserId(email), todayKey(-1)],
  );
  await page.getByRole("button", { name: "Copy yesterday" }).click();
  await toast(page, "Copied 1 item from yesterday");
  await expect(page.getByTestId("eaten-list")).toContainText("Lean Turkey Chili");
});

test("remove an entry puts leftovers back", async ({ page }) => {
  await signIn(page);
  await page.goto("/recipes/ex-chili");
  await page.getByRole("button", { name: "I cooked this batch" }).click();
  await expect(page.getByTestId("leftovers")).toContainText("6 of 6 servings left");

  await page.goto("/today");
  const log = page.getByTestId("log-meal");
  await log.getByLabel("Recipe").selectOption("ex-chili");
  await log.locator("#t-amt").fill("2");
  await log.getByRole("button", { name: "Log it" }).click();
  await toast(page, "Logged Lean Turkey Chili");

  await page.goto("/recipes/ex-chili");
  await expect(page.getByTestId("leftovers")).toContainText("4 of 6 servings left");

  await page.goto("/today");
  await page.getByRole("button", { name: "Remove Lean Turkey Chili" }).click();
  await toast(page, "Removed");
  await expect(page.getByText("Nothing logged yet today.")).toBeVisible();
  await page.goto("/recipes/ex-chili");
  await expect(page.getByTestId("leftovers")).toContainText("6 of 6 servings left");
});

test("weigh-in", async ({ page }) => {
  await signIn(page);
  const bw = page.getByTestId("body-weight");
  await bw.getByLabel(/Today's weight/).fill("185");
  await bw.getByRole("button", { name: "Log weigh-in" }).click();
  await toast(page, "Weigh-in saved: 185 lb");
  await expect(bw).toContainText("7-day average 185 lb");
});

test("rest-day targets", async ({ page }) => {
  await signIn(page);
  const panel = page.getByTestId("targets-panel");
  if (!(await panel.evaluate((el) => (el as HTMLDetailsElement).open))) await panel.locator("summary").click();
  await panel.getByLabel("Use different targets on rest days").check();
  await panel.getByRole("button", { name: "Suggest from training targets" }).click();
  // Default training targets 2,200 kcal → rest 1,980 kcal (−10%), same protein and fat, carbs −55 g.
  await expect(panel.locator("#r-kcal")).toHaveValue("1980");
  await expect(panel.locator("#r-p")).toHaveValue("180");
  await expect(panel.locator("#r-c")).toHaveValue("165");
  await panel.getByRole("button", { name: "Save targets" }).click();
  await toast(page, "Targets saved");

  const seg = page.getByRole("group", { name: "Day type" });
  await seg.getByRole("button", { name: "Rest day" }).click();
  await expect(seg.getByRole("button", { name: "Rest day" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("today-totals")).toContainText("1,980");
});

test("body-weight calculator matches the worked example", async ({ page }) => {
  await signIn(page);
  const panel = page.getByTestId("targets-panel");
  if (!(await panel.evaluate((el) => (el as HTMLDetailsElement).open))) await panel.locator("summary").click();
  await panel.locator("#c-wt").fill("185");
  await panel.getByLabel("Feet").fill("5");
  await panel.getByLabel("Inches").fill("10");
  await panel.locator("#c-age").fill("32");
  await panel.locator("#c-sex").selectOption("male");
  await panel.locator("#c-act").selectOption("mod");
  await panel.locator("#c-goal").selectOption("cut");
  await panel.getByRole("button", { name: /calculate/i }).click();
  const out = panel.getByTestId("calc-result");
  await expect(out).toContainText("2,230");
  await expect(out).toContainText("185 g");
  await expect(out).toContainText("233 g");
  await expect(out).toContainText("62 g");
  await expect(out).toContainText("1,795");
  await expect(out).toContainText("2,783");
});
