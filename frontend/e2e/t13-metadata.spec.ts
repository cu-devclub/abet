import { expect, test, request, type APIRequestContext } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import JSZip from 'jszip'
import { BASE_URL, MAIN_API, REPO_ROOT, devProject } from './env.ts'
import { json, unique } from './api.ts'
import { makePdf, pdfPages, pdfText } from './pdf.ts'

// T13: metadata.xlsx course folder (D30/D30a). Real builds through RabbitMQ. All data is temporary and removed in afterAll;
// institution settings and the custom template are restored to what they were before.
const SHOTS = process.env.T13_SHOTS
const TPL_DIR = process.env.T13_TEMPLATE_DIR ?? join(REPO_ROOT, 'portfolio-service', 'templates', 'instructor-package')
const TOP = 'course-id-course-name'
const COURSE = '2301266'
const INST = `${MAIN_API}/config/institution`
const TPL = `${MAIN_API}/config/course-template`
const tag = unique('T13')
const UNI = `Uni ${tag}`
const SCH = `School ${tag}`
const here = dirname(fileURLToPath(import.meta.url))

function dc(args: string[], input?: string | Buffer): Buffer {
  return execFileSync('docker', ['compose', '-p', devProject(), '-f', 'compose.yaml', '-f', 'compose.dev.yaml', ...args], {
    cwd: REPO_ROOT,
    input,
    maxBuffer: 64 * 1024 * 1024,
  })
}
function session(email: string): string {
  const out = dc(['exec', '-T', 'auth-service', 'go', 'run', './cmd/devsession', email]).toString().trim()
  const m = /^abet_session=(.+)$/m.exec(out)
  if (!m) throw new Error('devsession printed no cookie')
  return m[1]
}
function superEmail(): string {
  const out = dc([
    'exec',
    '-T',
    'postgres',
    'sh',
    '-c',
    'PGPASSWORD="$POSTGRES_PASSWORD" psql -At -U "$POSTGRES_USER" -d "$MAIN_DB_NAME" -c "select email from users where role=\'super_admin\' order by created_at limit 1"',
  ]).toString()
  return out.trim().split('\n')[0]
}
const cookieState = (value: string) => ({
  cookies: [
    {
      name: 'abet_session',
      value,
      domain: new URL(BASE_URL).hostname,
      path: '/',
      expires: Math.floor(Date.now() / 1000) + 3600,
      httpOnly: true,
      secure: false,
      sameSite: 'Lax' as const,
    },
  ],
  origins: [],
})
/** One PDF page as PNG (poppler runs in the portfolio container). */
function pagePng(pdf: Buffer, page: number): Buffer {
  return dc(
    [
      'exec',
      '-T',
      'portfolio-service',
      'pdftocairo',
      '-png',
      '-r',
      '70',
      '-f',
      String(page),
      '-l',
      String(page),
      '-singlefile',
      '-',
      '-',
    ],
    pdf,
  )
}

function addDir(zip: JSZip, dir: string, prefix: string) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) addDir(zip, p, `${prefix}${name}/`)
    else zip.file(`${prefix}${name}`, readFileSync(p))
  }
}
/** The new template folder with 01-meta/metadata.xlsx = `xlsx` (default: metadataExample.xlsx) and a real overall-grades.pdf. */
async function pkg(opts: { xlsx?: Buffer; only?: boolean; skipGrades?: boolean } = {}): Promise<Buffer> {
  const zip = new JSZip()
  addDir(zip, join(TPL_DIR, TOP), `${TOP}/`)
  zip.file(`${TOP}/01-meta/metadata.xlsx`, opts.xlsx ?? readFileSync(join(TPL_DIR, 'metadataExample.xlsx')))
  if (opts.only) for (const n of Object.keys(zip.files)) if (!/\/(01-meta|90-grades)\//.test(n) && !n.endsWith('/')) zip.remove(n)
  if (opts.skipGrades) zip.remove(`${TOP}/90-grades/overall-grades.pdf`)
  else zip.file(`${TOP}/90-grades/overall-grades.pdf`, makePdf('Overall grades'))
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}

interface Issue {
  severity: string
  code: string
  description: string
  location: string
}
let sup: APIRequestContext
let superSession = ''
let tmp = ''
let before: { university_name: string; school_name: string }
let tplBefore: { source: string }
let dept: { id: string }
let curr: { id: string }
const created: string[] = []
const variants: Record<string, Buffer> = {}
const pdfs: Record<string, Buffer> = {}

async function offering(year: number, semester: number, name = `Elementary Data Literacy ${tag}`) {
  const o = await json(
    await sup.post(`${MAIN_API}/offerings`, {
      data: { course_code: COURSE, course_name: name, curriculum_id: curr.id, academic_year: year, semester },
    }),
    201,
  )
  created.push(o.id)
  return o.id as string
}
async function submit(id: string, zip: Buffer) {
  return sup.post(`${MAIN_API}/offerings/${id}/submissions`, {
    multipart: { file: { name: 'pkg.zip', mimeType: 'application/zip', buffer: zip } },
  })
}
async function row(year: number) {
  const list = await json(await sup.get(`${MAIN_API}/portfolios?academic_year=${year}&curriculum_id=${curr.id}`), 200)
  return list.items[0]
}
/** Upload a course folder that must be accepted, wait for Generated, return the PDF bytes. */
async function generate(id: string, year: number, zip: Buffer): Promise<Buffer> {
  const res = await submit(id, zip)
  const text = await res.text()
  expect(res.status(), text).toBe(201)
  if (JSON.parse(text).status === 'invalid') throw new Error(`rejected: ${JSON.stringify(JSON.parse(text).issues)}`)
  await expect
    .poll(async () => (await row(year)).latest_submission.status, { timeout: 8 * 60_000, intervals: [5000] })
    .toMatch(/generated|failed|invalid/)
  expect((await row(year)).latest_submission.status).toBe('generated')
  const pdf = await sup.get(`${MAIN_API}/offerings/${id}/portfolio.pdf`)
  expect(pdf.status()).toBe(200)
  return pdf.body()
}

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 't13-'))
  execFileSync('python', ['-I', join(here, 't13-variants.py'), join(TPL_DIR, 'metadataExample.xlsx'), tmp])
  variants.so7 = readFileSync(join(tmp, 'so7.xlsx'))
  variants.sum90 = readFileSync(join(tmp, 'sum90.xlsx'))
  superSession = session(superEmail())
  sup = await request.newContext({ baseURL: BASE_URL, storageState: cookieState(superSession) })
  before = await json(await sup.get(INST), 200)
  tplBefore = await json(await sup.get(TPL), 200)
  dept = await json(await sup.post(`${MAIN_API}/departments`, { data: { code: tag, name: `T13 Dept ${tag}` } }), 201)
  curr = await json(
    await sup.post(`${MAIN_API}/curricula`, { data: { code: tag, name: `T13 Curr ${tag}`, department_id: dept.id } }),
    201,
  )
})
test.afterAll(async () => {
  if (!sup) return
  if (created.length) await sup.post(`${MAIN_API}/offerings/bulk-delete`, { data: { ids: created } }).catch(() => undefined)
  if (curr) await sup.delete(`${MAIN_API}/curricula/${curr.id}`).catch(() => undefined)
  if (dept) await sup.delete(`${MAIN_API}/departments/${dept.id}`).catch(() => undefined)
  if (before) await sup.put(INST, { data: before }).catch(() => undefined)
  if (tplBefore?.source === 'default') await sup.delete(TPL).catch(() => undefined)
  await sup.dispose()
  if (tmp) rmSync(tmp, { recursive: true, force: true })
})

test('institution API: non-super 403 over HTTP, super saves + trims, 201 chars -> 400', async () => {
  const mail = `t13-${tag.toLowerCase()}@chula.ac.th`
  const u = await json(
    await sup.post(`${MAIN_API}/users`, {
      data: { email: mail, role: 'instructor', department_id: dept.id, curriculum_id: curr.id },
    }),
    201,
  )
  try {
    const ictx = await request.newContext({ baseURL: BASE_URL, storageState: cookieState(session(mail)) })
    expect((await ictx.get(INST)).status()).toBe(403)
    expect((await ictx.put(INST, { data: { university_name: 'x', school_name: 'y' } })).status()).toBe(403)
    await ictx.dispose()
    const anon = await request.newContext({ baseURL: BASE_URL })
    expect((await anon.get(INST)).status()).toBe(401)
    await anon.dispose()
  } finally {
    await sup.delete(`${MAIN_API}/users/${u.id}`).catch(() => undefined)
  }
  expect(await json(await sup.put(INST, { data: { university_name: `  ${UNI}  `, school_name: ` ${SCH} ` } }), 200)).toEqual({
    university_name: UNI,
    school_name: SCH,
  })
  expect(await json(await sup.get(INST), 200)).toEqual({ university_name: UNI, school_name: SCH })
  expect((await sup.put(INST, { data: { university_name: 'x'.repeat(201), school_name: '' } })).status()).toBe(400)
})

test('UI: Institution card saves and persists', async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: cookieState(superSession) })
  const page = await ctx.newPage()
  await page.goto('/config')
  await expect(page.getByRole('heading', { name: 'Institution' })).toBeVisible()
  await expect(page.getByLabel('University name')).toHaveValue(UNI)
  await page.getByLabel('School name').fill(`${SCH} UI`)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Institution saved.')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('School name')).toHaveValue(`${SCH} UI`)
  await expect(page.getByText('01-meta/metadata.xlsx')).toBeVisible()
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true })
    await page.screenshot({ path: `${SHOTS}/01-system-config.png` })
  }
  await json(await sup.put(INST, { data: { university_name: UNI, school_name: SCH } }), 200)
  await ctx.close()
})

test('Download Template: new layout (01-meta/metadata.xlsx, no 00-meta)', async () => {
  const dl = await sup.get(`${MAIN_API}/templates/instructor-package.zip`)
  expect(dl.status()).toBe(200)
  const names = Object.keys((await JSZip.loadAsync(await dl.body())).files)
  expect(names.some((n) => n.endsWith('01-meta/metadata.xlsx'))).toBe(true)
  expect(names.some((n) => n.includes('00-meta') || n.includes('01-syllabus') || n.endsWith('.csv'))).toBe(false)
  expect(names.some((n) => n.endsWith('README_FIRST.txt'))).toBe(true)
})

test('build: example metadata -> Generated; DB name, semester label, university/school, 5 SO columns, schedule, thresholds', async () => {
  const id = await offering(2026, 1)
  pdfs.good = await generate(id, 2026, await pkg())
  const all = pdfText(pdfs.good, 1, 20)
  expect(all).toContain(`Elementary Data Literacy ${tag}`)
  expect(all).toContain('Semester 1 / 2026')
  expect(all).toContain(UNI)
  expect(all).toContain(SCH)
  for (const so of ['SO1', 'SO2', 'SO3', 'SO4', 'SO5']) expect(all).toContain(so)
  expect(all).not.toContain('SO6')
  expect(all).toContain('Introduction to Data Literacy')
  expect(all).toContain('Final Exam Week')
  expect(all).toContain('Asst Prof Dr Alice Smith')
  expect(all).toContain('85')
  expect(all).toMatch(/Otherwise/i)
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true })
    writeFileSync(join(SHOTS, 'good.pdf'), pdfs.good)
    writeFileSync(join(SHOTS, 'pdf-page-1.png'), pagePng(pdfs.good, 1))
    // the page with the CLO x SO table
    const so = [...Array(Math.min(pdfPages(pdfs.good), 12)).keys()]
      .map((i) => i + 1)
      .find((p) => pdfText(pdfs.good, p, p).includes('SO5'))
    writeFileSync(join(SHOTS, `pdf-page-${so ?? 2}.png`), pagePng(pdfs.good, so ?? 2))
  }
})

test('build: SO1..SO7 variant -> 7 SO columns', async () => {
  const id = await offering(2030, 1)
  pdfs.so7 = await generate(id, 2030, await pkg({ xlsx: variants.so7 }))
  const all = pdfText(pdfs.so7, 1, 20)
  for (const so of ['SO1', 'SO2', 'SO3', 'SO4', 'SO5', 'SO6', 'SO7']) expect(all).toContain(so)
})

test('build: only 01-meta + 90-grades -> Generated (warnings allowed)', async () => {
  const long = `Elementary Data Literacy ${tag} and Advanced Computational Methods for Statistics and Analytics`
  const id = await offering(2027, 1, long)
  pdfs.min = await generate(id, 2027, await pkg({ only: true }))
  expect(pdfText(pdfs.min, 1, 10)).toContain('Elementary Data Literacy')
  if (SHOTS) writeFileSync(join(SHOTS, 'footer-long-name-p2.png'), pagePng(pdfs.min, 2)) // footer with a long course name
})

test('errors: old format, bad xlsx (assessment sum 90), missing overall-grades.pdf', async () => {
  const id = await offering(2028, 1)
  const expectError = async (zip: Buffer, re: RegExp) => {
    const res = await submit(id, zip)
    const body = await res.json()
    expect(res.status(), JSON.stringify(body)).toBe(201)
    expect(body.status).toBe('invalid')
    const errs = (body.issues as Issue[]).filter((i) => i.severity === 'error')
    expect(errs.length).toBeGreaterThan(0)
    expect(JSON.stringify(errs)).toMatch(re)
    return errs
  }
  const old = new JSZip()
  old.file(`${TOP}/00-meta/instructor_course_identity_template.csv`, 'a,b\n1,2\n')
  old.file(`${TOP}/01-syllabus/instructor_syllabus_abet_reference.csv`, 'a\n')
  old.file(`${TOP}/90-grades/overall-grades.pdf`, makePdf('x'))
  await expectError(await old.generateAsync({ type: 'nodebuffer' }), /old course folder format|new template/i)
  const bad = await expectError(await pkg({ xlsx: variants.sum90 }), /assessment/i)
  expect(JSON.stringify(bad)).toContain("Sheet 'assessment'") // a sum has no single cell; cell-level errors are covered by unit tests
  await expectError(await pkg({ skipGrades: true }), /overall-grades/i)
})

test('screenshot: issues modal for a bad xlsx', async ({ browser }) => {
  test.skip(!SHOTS, 'T13_SHOTS not set')
  const ctx = await browser.newContext({ storageState: cookieState(superSession) })
  const page = await ctx.newPage()
  const id = await offering(2029, 1)
  expect((await submit(id, await pkg({ xlsx: variants.sum90 }))).status()).toBe(201)
  await page.goto('/portfolios?year=2029')
  await page.getByRole('button', { name: 'View Processing Errors' }).first().click()
  await expect(page.getByRole('dialog', { name: 'Problems found in the course folder' })).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/02-issues-bad-xlsx.png` })
  await ctx.close()
})
