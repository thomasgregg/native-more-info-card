import { defineConfig } from '@playwright/test';

const browserName = process.env.HA_TEST_BROWSER || 'chromium';
if (browserName !== 'chromium' && browserName !== 'firefox' && browserName !== 'webkit') {
  throw new Error('HA_TEST_BROWSER must be chromium, firefox or webkit');
}
export default defineConfig({
  testDir: './tests', timeout: 35000, workers: 1,
  use: {
    browserName, headless: true, deviceScaleFactor: process.env.CAPTURE_README ? 2 : 1,
    launchOptions: { executablePath: browserName === 'chromium' ? process.env.CHROMIUM_PATH || undefined : undefined },
  },
  webServer: { command: 'node tests/serve.mjs', url: 'http://127.0.0.1:8765', reuseExistingServer: false },
});
