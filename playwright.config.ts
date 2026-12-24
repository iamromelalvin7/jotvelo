import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run the real app (Expo web build of the same React Native code) in WebKit,
 * the engine every iPhone browser uses. Start the dev server yourself (`npx expo start --web`)
 * or let Playwright start it.
 */
export default defineConfig({
  testDir: 'e2e',
  outputDir: '.playwright-artifacts/test-results',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: '.playwright-artifacts/report', open: 'never' }]],
  use: {
    baseURL: 'http://localhost:8081',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'iphone-webkit', use: { ...devices['iPhone 15'], browserName: 'webkit', viewport: { width: 390, height: 844 } } }],
  webServer: {
    command: 'npx expo start --web --port 8081',
    url: 'http://localhost:8081',
    reuseExistingServer: true,
    timeout: 240_000,
  },
});
