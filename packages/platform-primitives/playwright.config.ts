import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:5199';

// Only Chromium implements all features natively, see the browser support section of the README.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: { ...devices['Desktop Chrome'], baseURL },
  projects: [
    { name: 'native' },
    {
      // Chromium has no switch for interest invokers, so only this polyfill can be tested without another browser.
      name: 'focusgroup-polyfill',
      testMatch: 'conformance.spec.ts',
      use: { launchOptions: { args: ['--disable-blink-features=Focusgroup'] } },
    },
  ],
  webServer: { command: 'yarn run -T vite', url: baseURL, reuseExistingServer: !process.env.CI },
});
