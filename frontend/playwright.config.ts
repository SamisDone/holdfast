import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/start-stack.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // More browsers at once only wait for the development servers.
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "log in", testMatch: "save-sessions.ts" },
    { name: "chromium", testMatch: "*.spec.ts", dependencies: ["log in"] },
  ],
});
