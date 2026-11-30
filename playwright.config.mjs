import { defineConfig } from "@playwright/test";

const port = 3219;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL,
    browserName: "chromium",
    serviceWorkers: "block",
    locale: "ja-JP",
    viewport: { width: 390, height: 844 },
  },
  globalSetup: "./tests/e2e/serve-export.mjs",
});
