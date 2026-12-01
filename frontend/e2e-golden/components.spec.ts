import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { CASES } from './cases'
import { mockApi } from './fixtures'

// One screenshot per component state, taken from the golden-only gallery (gallery/gallery.tsx). Same frozen clock as the page goldens.
const NOW = new Date('2026-10-15T03:00:00Z')
const GALLERY = '/e2e-golden/gallery/index.html'
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })

const users = [
  { id: 'i1', email: 'niran@example.edu', name: 'Niran Instructor', role: 'instructor' },
  { id: 'i2', email: 'pranee@example.edu', name: 'Pranee Lecturer', role: 'instructor' },
  { id: 's1', email: 'anan@example.edu', name: 'Anan Staff', role: 'staff' },
  { id: 's2', email: 'wipa@example.edu', name: 'Wipa Staff', role: 'staff' },
].map((u) => ({ ...u, picture_url: null, department: null, curriculum: null, admin_scope: null, last_login_at: null, editable: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }))

const summary = { rows: 4, courses_create: 2, courses_update: 1, courses_keep: 1, courses_delete: 0, courses_kept_with_uploads: 0, access_add: 3, access_update: 1, access_remove: 0, users_create: 1, users_role_raised: 0 }
const plan = {
  applied: false,
  summary,
  courses: [
    { action: 'create', course_code: '2110101', course_name: 'Computer Programming', semester: 1, note: '' },
    { action: 'update', course_code: '2301107', course_name: 'Calculus I', semester: 1, note: 'Name changed' },
  ],
  access: [{ action: 'add', course_code: '2110101', semester: 1, email: 'niran@example.edu', role: 'instructor', can_upload: true, can_download: true }],
  users: [{ action: 'create', email: 'new.teacher@example.edu', role: 'instructor' }],
  errors: [] as { row: number; message: string }[],
}
const planWithErrors = { ...plan, errors: [{ row: 3, message: 'Semester must be 1, 2 or 3.' }, { row: 5, message: 'Unknown role "teacher".' }] }

/** Extra read/preview routes the page goldens do not need. Registered after mockApi, so these win; everything else falls back. */
async function mockGalleryExtras(page: Page, state: string) {
  await page.route('**/auth/api/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace('/auth/api/v1', '')
    const method = route.request().method()
    if (method === 'GET' && path === '/users') return route.fulfill(json({ items: users }))
    if (method === 'GET' && path === '/dev/act-as/users') {
      return route.fulfill(json({ users: users.map((u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, department_id: null, curriculum_id: null })) }))
    }
    if (method === 'GET' && path === '/offerings/none/access') return route.fulfill(json({ items: [] }))
    if (method === 'GET' && /^\/curricula\/[^/]+\/cover/.test(path)) return route.fulfill({ status: 200, contentType: 'text/html', body: '<body style="background:#e5e7eb"></body>' })
    if (method === 'POST' && path === '/offerings/import/preview') {
      return route.fulfill(state === 'preview-errors' ? json(planWithErrors, 422) : json(plan))
    }
    return route.fallback()
  })
}

for (const c of CASES) {
  for (const phone of c.phone ? [false, true] : [false]) {
    test(`${c.component} / ${c.state}${phone ? ' (phone)' : ''}`, async ({ page }) => {
      const scenario = c.component === 'AppShell' && c.state === 'instructor' ? 'instructor' : 'super'
      const missed = await mockApi(page, scenario)
      await mockGalleryExtras(page, c.state)
      await page.clock.setFixedTime(NOW)
      await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1440, height: 900 })
      await page.addInitScript(() => localStorage.setItem('abet.sidebar.collapsed', '0'))

      const query = new URLSearchParams({ c: c.component, s: c.state, w: String(c.w ?? 720), h: String(c.h ?? 0) })
      if (c.end) query.set('end', '1')
      await page.goto(`${GALLERY}?${query}`)
      await expect(page.locator('#gallery-error')).toHaveCount(0)
      await expect(page.locator('#stage')).toBeVisible()
      await c.act?.(page)
      await page.waitForLoadState('networkidle')
      if (!c.spin) await expect(page.locator('.animate-spin')).toHaveCount(0)
      await page.evaluate(() => document.fonts.ready)
      if (c.state !== 'shown') await page.mouse.move(1, 1) // park the pointer, except where the hover is the point

      const target =
        c.shot === 'dialog' ? page.locator('[role="dialog"][aria-modal="true"]')
        : c.shot === 'page' ? page
        : page.locator(c.shot ?? '#stage')
      await expect(target).toHaveScreenshot([c.component, `${c.state}${phone ? '-phone' : ''}.png`])
      expect(missed, 'API calls without a fixture').toEqual([])
    })
  }
}

// Every component file must have at least one golden: adding a component without a case fails here.
test('every component file has a golden case', () => {
  const root = join(process.cwd(), 'src')
  const files: string[] = []
  const add = (dir: string) => readdirSync(join(root, dir)).forEach((f) => /\.tsx$/.test(f) && !/\.test\.tsx$/.test(f) && files.push(f.replace('.tsx', '')))
  add('components/ui')
  add('components/layout')
  add('features/shared')
  for (const feature of readdirSync(join(root, 'features'))) {
    try {
      add(join('features', feature, 'components'))
    } catch {
      // feature without a components folder
    }
  }
  const covered = new Set(CASES.map((c) => c.component))
  expect(files.filter((f) => !covered.has(f)), 'component files with no golden case').toEqual([])
})
