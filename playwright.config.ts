import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
export const TEST_DB = process.env.E2E_DATABASE_URL ?? "postgresql://prep:prep@localhost:5432/prep_test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
    { name: "phone", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "node scripts/e2e-server.mjs",
    url: `http://localhost:${PORT}/login`,
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
    env: {
      PORT: String(PORT),
      DATABASE_URL: TEST_DB,
      DIRECT_URL: TEST_DB,
      AUTH_MODE: "dev",
      DEV_AUTH_SECRET: "e2e-secret-0123456789abcdef",
      AI_MOCK: "1",
      AI_CALLS_PER_HOUR: "1000",
      NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
      NEXT_DIST_DIR: ".next-e2e",
    },
  },
});
