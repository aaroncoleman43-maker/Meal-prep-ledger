import { test } from "@playwright/test";
import { noHorizontalScroll, signIn } from "./helpers";

test("no horizontal page scroll on any screen", async ({ page }) => {
  await signIn(page);
  for (const path of ["/today", "/build", "/plan", "/plan/prep", "/recipes", "/recipes/ex-burrito", "/settings/import"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await noHorizontalScroll(page);
  }
});
