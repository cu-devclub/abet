import { defineConfig, devices } from '@playwright/test'

// No globalSetup (no seed.sql): safe on a dev DB with real data.
// Run: npx playwright test -c e2e/t13-metadata.config.ts   (T13_SHOTS=<dir> saves screenshots + PDF page images)
export default defineConfig({
  testDir: '.',
  testMatch: 't13-metadata.spec.ts',
  timeout: 600_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:8000' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
})
