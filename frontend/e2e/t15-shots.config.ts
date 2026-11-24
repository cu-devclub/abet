import { defineConfig, devices } from '@playwright/test'

// Read-only screenshots of Courses + Course Portfolios (T15). Run: T15_SHOTS=<dir> npx playwright test -c e2e/t15-shots.config.ts
export default defineConfig({
  testDir: '.',
  testMatch: 't15-shots.spec.ts',
  timeout: 120_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:8000' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
