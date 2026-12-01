import { defineConfig } from '@playwright/test'

// Golden (screenshot) suite. Fully mocked API: no backend, no database, no login. Run: `npm run golden`.
// It builds the app and serves the build, so what you compare is the real production CSS/JS.
const PORT = 5199

export default defineConfig({
  testDir: '.',
  testMatch: 'golden.spec.ts',
  outputDir: '../test-results-golden',
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}-{platform}{ext}',
  timeout: 30_000,
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: '../playwright-report-golden', open: 'never' }]],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide' } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'en-US',
    timezoneId: 'Asia/Bangkok',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: `npx vite build --outDir dist-golden --emptyOutDir && npx vite preview --outDir dist-golden --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/login`,
    cwd: '..',
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
