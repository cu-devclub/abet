import { expect, test, type Page } from '@playwright/test'
import { mockApi, type Scenario } from './fixtures'

// "Today" for the whole suite: 2026-10-15 10:00 in Bangkok. Only Date is frozen; timers still run.
const NOW = new Date('2026-10-15T03:00:00Z')

async function open(page: Page, scenario: Scenario, url: string, opts: { collapsed?: boolean } = {}) {
  const missed = await mockApi(page, scenario)
  await page.clock.setFixedTime(NOW)
  // Phone shots use the collapsed sidebar (an expanded one leaves ~130 px for content); the sidebar specs pick explicitly.
  const collapsed = opts.collapsed ?? test.info().project.name === 'phone'
  await page.addInitScript((value) => localStorage.setItem('abet.sidebar.collapsed', value), collapsed ? '1' : '0')
  await page.goto(url)
  return missed
}

/** Wait until nothing is loading, then freeze the page for a pixel comparison. */
async function shot(page: Page, name: string, missed: string[]) {
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.animate-spin')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(1, 1)
  await expect(page).toHaveScreenshot(`${name}.png`)
  expect(missed, 'API calls without a fixture').toEqual([])
}

const row = (page: Page, code: string) => page.locator('tr', { hasText: code })

test.describe('Courses', () => {
  test('super admin, several departments', async ({ page }) => {
    const missed = await open(page, 'super', '/courses')
    // Nothing is listed until a department and curriculum are picked.
    await expect(page.getByText('Select a department and curriculum above')).toBeVisible()
    await expect(page.getByText('Introduction to Data Structures')).toHaveCount(0)
    await shot(page, 'courses-super-all-departments', missed)
  })

  test('admin with one department and curriculum (auto-selected)', async ({ page }) => {
    const missed = await open(page, 'admin', '/courses')
    await expect(page).toHaveURL(/dept=d1/)
    await expect(page).toHaveURL(/cur=c1/)
    await expect(page.getByText('Introduction to Data Structures')).toBeVisible()
    await shot(page, 'courses-admin-single-curriculum', missed)
  })

  test('empty state', async ({ page }) => {
    const missed = await open(page, 'super', '/courses?dept=d1&cur=c1&year=2024')
    await expect(page.getByText('No matching course found')).toBeVisible()
    await shot(page, 'courses-empty', missed)
  })

  test('row expanded: who can upload or download', async ({ page }) => {
    const missed = await open(page, 'super', '/courses?dept=d1&cur=c1')
    await page.getByRole('button', { name: 'Expand assigned users of 2301107' }).click()
    await expect(page.getByText('Anan Staff')).toBeVisible()
    await shot(page, 'courses-row-expanded', missed)
  })
})

test.describe('Course Portfolios', () => {
  test('action slots line up (upload, download, both, failed, none)', async ({ page }) => {
    const missed = await open(page, 'instructor', '/portfolios')
    await expect(page).toHaveURL(/cur=c1/)
    await expect(row(page, '2110201')).toBeVisible()
    await shot(page, 'portfolios-action-slots', missed)
  })

  test('empty state', async ({ page }) => {
    const missed = await open(page, 'instructor', '/portfolios?dept=d1&cur=c1&year=2024')
    await expect(page.getByText('No matching course found')).toBeVisible()
    await shot(page, 'portfolios-empty', missed)
  })

  test('modal: Upload course folder', async ({ page }) => {
    const missed = await open(page, 'instructor', '/portfolios?dept=d1&cur=c1')
    await row(page, '2110101').getByRole('button', { name: 'Upload course folder' }).click()
    await expect(page.getByRole('dialog', { name: 'Upload course folder' })).toBeVisible()
    await shot(page, 'modal-upload-course-package', missed)
  })

  test('modal: Problems found', async ({ page }) => {
    const missed = await open(page, 'instructor', '/portfolios?dept=d1&cur=c1')
    await row(page, '2110327').getByTitle('Click to view processing errors').click()
    await expect(
      page.getByRole('dialog', { name: 'Problems found in the course folder' }).getByText('Missing syllabus'),
    ).toBeVisible()
    await shot(page, 'modal-problems-found', missed)
  })
})

test.describe('Add courses modal', () => {
  test('Import dialog', async ({ page }) => {
    const missed = await open(page, 'super', '/courses?dept=d1&cur=c1')
    await page.getByRole('button', { name: 'Import courses' }).click()
    await expect(page.getByRole('tab')).toHaveCount(0)
    await expect(page.getByText('Download blank XLSX template')).toBeVisible()
    await shot(page, 'modal-import-from-spreadsheet', missed)
  })
})

test.describe('Other pages', () => {
  test('System Config', async ({ page }) => {
    const missed = await open(page, 'super', '/config')
    await expect(page.getByLabel('University name')).toHaveValue('Example University')
    await expect(page.getByText('Custom', { exact: true })).toBeVisible()
    await shot(page, 'system-config', missed)
  })

  test('User Guide: how-to guides', async ({ page }) => {
    const missed = await open(page, 'instructor', '/guide')
    await expect(page.getByRole('link', { name: /Upload a course folder/ })).toBeVisible()
    await shot(page, 'guide-list-instructor', missed)
  })

  test('User Guide: a guide with steps', async ({ page }) => {
    const missed = await open(page, 'instructor', '/guide/find-course')
    await expect(page.getByRole('heading', { name: 'Find your course' })).toBeVisible()
    await expect(page.getByRole('img').first()).toBeVisible()
    await shot(page, 'guide-detail', missed)
  })

  test('User Guide: troubleshooting', async ({ page }) => {
    const missed = await open(page, 'admin', '/guide/troubleshooting')
    await expect(page.getByText('Access Denied: Insufficient Permissions')).toBeVisible()
    await shot(page, 'guide-troubleshooting-admin', missed)
  })

  test('User Guide: troubleshooting search', async ({ page }) => {
    const missed = await open(page, 'admin', '/guide/troubleshooting')
    await page.getByRole('textbox', { name: /Search problems/ }).fill('import')
    await expect(page.getByText('No matching problems')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Covers' })).toHaveCount(0)
    await shot(page, 'guide-troubleshooting-search', missed)
  })

  test('User Guide: reference', async ({ page }) => {
    const missed = await open(page, 'instructor', '/guide/reference')
    await expect(page.getByRole('heading', { name: 'Course folder names' })).toBeVisible()
    await shot(page, 'guide-reference-instructor', missed)
  })

  test('sidebar expanded', async ({ page }) => {
    const missed = await open(page, 'super', '/portfolios', { collapsed: false })
    await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible()
    await shot(page, 'sidebar-expanded', missed)
  })

  test('sidebar collapsed', async ({ page }) => {
    const missed = await open(page, 'super', '/portfolios', { collapsed: true })
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible()
    await shot(page, 'sidebar-collapsed', missed)
  })

  test('login page', async ({ page }) => {
    const missed = await open(page, 'anonymous', '/login')
    await expect(page.getByRole('link', { name: 'Sign in with Google' })).toBeVisible()
    await shot(page, 'login', missed)
  })
})
