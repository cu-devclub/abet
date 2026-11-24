import { mkdirSync } from 'node:fs'
import { test } from '@playwright/test'
import { BASE_URL, compose } from './env.ts'

const DIR = process.env.T15_SHOTS ?? 't15-shots'

function session(): string {
  const email = compose(['exec', '-T', 'postgres', 'sh', '-c',
    `PGPASSWORD="$POSTGRES_PASSWORD" psql -At -U "$POSTGRES_USER" -d "$MAIN_DB_NAME" -c "select email from users where role='super_admin' order by created_at limit 1"`])
    .trim().split('\n')[0]
  const out = compose(['exec', '-T', 'auth-service', 'go', 'run', './cmd/devsession', email]).trim()
  const m = /^abet_session=(.+)$/m.exec(out)
  if (!m) throw new Error('devsession printed no cookie')
  return m[1]
}

const sizes = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } }
const pages = { courses: '/courses', portfolios: '/portfolios' }

test('screenshots', async ({ browser }) => {
  mkdirSync(DIR, { recursive: true })
  const value = session()
  for (const [sn, viewport] of Object.entries(sizes)) {
    const ctx = await browser.newContext({ viewport })
    await ctx.addCookies([{ name: 'abet_session', value, domain: new URL(BASE_URL).hostname, path: '/', httpOnly: true, secure: false, sameSite: 'Lax' }])
    if (sn === 'phone' && process.env.T15_COLLAPSE) await ctx.addInitScript(() => localStorage.setItem('abet.sidebar.collapsed', '1'))
    const page = await ctx.newPage()
    for (const [pn, path] of Object.entries(pages)) {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(800)
      await page.screenshot({ path: `${DIR}/${process.env.T15_PHASE ?? 'before'}-${pn}-${sn}.png`, fullPage: true })
    }
    await ctx.close()
  }
})
