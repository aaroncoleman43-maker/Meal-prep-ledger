import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("step timer counts down, keeps running across screens, and finishes", async ({ page }) => {
  await page.clock.install();
  await signIn(page);
  await page.goto("/recipes/ex-chili");
  await page.getByTestId("steps").getByRole("button", { name: "⏱ 5 min" }).click();
  const dock = page.getByTestId("timers");
  await expect(dock).toContainText("Lean Turkey Chili: Cool and portion");
  await page.clock.runFor(2_000);
  await expect(dock).toContainText(/4:5\d/);
  // Client-side navigation keeps the dock mounted.
  await page.getByRole("link", { name: "Today" }).first().click();
  await page.waitForURL("**/today");
  await page.clock.runFor(5 * 60_000);
  await expect(dock).toContainText("Done");
  await expect(page.locator(".toast").filter({ hasText: "Timer done" }).first()).toBeVisible();
  await dock.getByRole("button", { name: "Dismiss" }).click();
  await expect(dock).not.toContainText("Done");
});
