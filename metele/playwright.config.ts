import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  // Emulate the supported calendar, not the CI runner’s UTC timezone.
  use: { baseURL: "http://localhost:5287", channel: "chrome", timezoneId: "America/Montevideo" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: "npm run db:migrate:local && npx vite dev --port 5287 --strictPort",
    url: "http://localhost:5287/api/health",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
