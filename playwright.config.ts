import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests', timeout: 35000, workers: 1,
  use: { browserName: 'chromium', headless: true, launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } },
  webServer: { command: 'node tests/serve.mjs', url: 'http://127.0.0.1:8765', reuseExistingServer: false },
});
