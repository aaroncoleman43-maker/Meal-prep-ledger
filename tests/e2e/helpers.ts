import { createHash, randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import pg from "pg";

const DB = process.env.E2E_DATABASE_URL ?? "postgresql://prep:prep@localhost:5432/prep_test";
const TZ = "America/New_York";

/** Same id the app gives a dev sign-in user (server/auth.ts). */
export const devUserId = (email: string) => "dev_" + createHash("sha256").update(email).digest("hex").slice(0, 24);

export const todayKey = (offsetDays = 0) => {
  const k = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const d = new Date(`${k}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};
export const todayWeekday = () => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${todayKey()}T00:00:00Z`).getUTCDay()]!;

/** Signs in a brand-new user so every test starts from an empty account. */
export async function signIn(page: Page): Promise<string> {
  const email = `e2e-${randomUUID().slice(0, 12)}@example.com`;
  await page.goto("/login");
  await page.fill("#email", email);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL("**/today");
  await expect(page.getByRole("heading", { name: "Daily macro goals" })).toBeVisible();
  return email;
}

export async function sql(text: string, values: unknown[] = []) {
  const c = new pg.Client({ connectionString: DB });
  await c.connect();
  try {
    return await c.query(text, values);
  } finally {
    await c.end();
  }
}

/** Waits for the toast that confirms a save. */
export const toast = (page: Page, text: string | RegExp) => expect(page.locator(".toast-stack .toast").filter({ hasText: text }).first()).toBeVisible();

export async function noHorizontalScroll(page: Page) {
  const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, view: window.innerWidth }));
  expect(w.doc).toBeLessThanOrEqual(w.view);
}
