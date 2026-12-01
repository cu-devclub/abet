import { defineConfig } from '@playwright/test'

// Component goldens: one image per component state, from the golden-only gallery. Run: `npm run golden:components`.
const PORT = 5198

export default defineConfig({
  testDir: '.',
  testMatch: 'components.spec.ts',
  outputDir: '../test-results-golden-components',
  snapshotPathTemplate: '{testDir}/__screenshots__/components/{arg}-{platform}{ext}',
  timeout: 30_000,
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: '../playwright-report-golden-components', open: 'never' }]],
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide' } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'en-US',
    timezoneId: 'Asia/Bangkok',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: `npx vite build --config e2e-golden/vite.gallery.config.ts --outDir dist-gallery --emptyOutDir && npx vite preview --config e2e-golden/vite.gallery.config.ts --outDir dist-gallery --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/e2e-golden/gallery/index.html`,
    cwd: '..',
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
