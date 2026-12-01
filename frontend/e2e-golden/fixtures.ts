import type { Page, Route } from '@playwright/test'

// Fixed, fake API data for the golden (screenshot) suite. Nothing here talks to a real backend.
// Shapes mirror src/features/*/types.ts.

export type Scenario = 'super' | 'admin' | 'instructor' | 'anonymous'

const STAMP = '2026-01-01T00:00:00Z'
const ref = (id: string, code: string, name: string) => ({ id, code, name })

const D1 = ref('d1', 'CPE', 'Computer Engineering')
const D2 = ref('d2', 'EE', 'Electrical Engineering')
const D3 = ref('d3', 'CE', 'Civil Engineering')
const C1 = ref('c1', 'CPE-2022', 'B.Eng. Computer Engineering 2022')
const C2 = ref('c2', 'CPE-2018', 'B.Eng. Computer Engineering 2018')
const C3 = ref('c3', 'EE-2022', 'B.Eng. Electrical Engineering 2022')
const C4 = ref('c4', 'CE-2022', 'B.Eng. Civil Engineering 2022')

const departments = [
  { ...D1, curriculum_count: 2, created_at: STAMP, updated_at: STAMP },
  { ...D2, curriculum_count: 1, created_at: STAMP, updated_at: STAMP },
  { ...D3, curriculum_count: 1, created_at: STAMP, updated_at: STAMP },
]
const curricula = [
  { ...C1, department: D1, cover: null, created_at: STAMP, updated_at: STAMP },
  { ...C2, department: D1, cover: null, created_at: STAMP, updated_at: STAMP },
  { ...C3, department: D2, cover: null, created_at: STAMP, updated_at: STAMP },
  { ...C4, department: D3, cover: null, created_at: STAMP, updated_at: STAMP },
]

const baseUser = { picture_url: null, last_login_at: null, editable: true, created_at: STAMP, updated_at: STAMP }
const noCaps = { manage_org: false, manage_users: false, manage_courses: false, manage_covers: false, manage_system: false }

const me = {
  super: {
    user: { ...baseUser, id: 'u-super', email: 'root@example.edu', name: 'Somchai Admin', role: 'super_admin', department: null, curriculum: null, admin_scope: null },
    capabilities: { manage_org: true, manage_users: true, manage_courses: true, manage_covers: true, manage_system: true },
  },
  admin: {
    user: {
      ...baseUser, id: 'u-admin', email: 'admin@example.edu', name: 'Malee Admin', role: 'admin', department: D1, curriculum: C1,
      admin_scope: { departments: [D1], curricula: [C1] },
    },
    capabilities: { ...noCaps, manage_users: true, manage_courses: true, manage_covers: true },
  },
  instructor: {
    user: { ...baseUser, id: 'u-inst', email: 'teacher@example.edu', name: 'Niran Instructor', role: 'instructor', department: D1, curriculum: C1, admin_scope: null },
    capabilities: noCaps,
  },
}

const offering = (n: number, code: string, name: string, semester: number, cur: typeof C1, dep: typeof D1, instructors: number, staff: number) => ({
  id: `o${n}`, course_id: `course${n}`, course_code: code, course_name: name, academic_year: 2026, semester, curriculum: cur, department: dep,
  instructor_count: instructors, staff_count: staff, has_submissions: false, created_at: STAMP, updated_at: STAMP,
})

const offerings = [
  offering(1, '2301107', 'Calculus I', 1, C1, D1, 2, 1),
  offering(2, '2110101', 'Computer Programming', 1, C1, D1, 1, 0),
  offering(3, '2110211', 'Introduction to Data Structures', 2, C1, D1, 0, 0), // unassigned: amber row
  offering(4, '2110327', 'Algorithm Design', 2, C2, D1, 3, 2),
  offering(5, '2102201', 'Circuit Analysis', 1, C3, D2, 1, 1),
  offering(6, '2103213', 'Engineering Mechanics', 1, C4, D3, 2, 0),
]

const access = [
  { user_id: 'i1', name: 'Niran Instructor', email: 'niran@example.edu', role: 'instructor', can_upload: true, can_download: true, is_default: false, default_reason: null, source: 'csv' },
  { user_id: 'i2', name: 'Pranee Lecturer', email: 'pranee@example.edu', role: 'instructor', can_upload: true, can_download: false, is_default: false, default_reason: null, source: 'manual' },
  { user_id: 's1', name: 'Anan Staff', email: 'anan@example.edu', role: 'staff', can_upload: false, can_download: true, is_default: false, default_reason: null, source: 'manual' },
]

const submission = (id: string, offeringId: string, status: string, errors: number, warnings: number, at: string) => ({
  id, offering_id: offeringId, status, original_filename: 'course-package.zip', size_bytes: 12_582_912,
  uploaded_by: { id: 'i1', name: 'Niran Instructor', email: 'niran@example.edu' },
  error_count: errors, warning_count: warnings, created_at: at, completed_at: at,
})

const portfolioRow = (n: number, code: string, name: string, semester: number, can_upload: boolean, can_download: boolean, pdf: boolean, sub: ReturnType<typeof submission> | null) => ({
  offering_id: `p${n}`, course_code: code, course_name: name, academic_year: 2026, semester, curriculum: C1, department: D1,
  can_upload, can_download, latest_submission: sub, pdf_available: pdf,
})

// One row per action-slot combination, so the golden shows whether the buttons line up.
const portfolios = [
  portfolioRow(1, '2110101', 'Computer Programming', 1, true, false, false, null), // upload only
  portfolioRow(2, '2301107', 'Calculus I', 1, false, true, true, submission('s2', 'p2', 'generated', 0, 0, '2026-09-20T03:30:00Z')), // download only
  portfolioRow(3, '2110211', 'Introduction to Data Structures', 2, true, true, true, submission('s3', 'p3', 'generated', 0, 1, '2026-09-28T08:15:00Z')), // both
  portfolioRow(4, '2110327', 'Algorithm Design', 2, true, false, false, submission('s4', 'p4', 'invalid', 2, 1, '2026-10-02T11:45:00Z')), // failed
  portfolioRow(5, '2110201', 'Discrete Mathematics', 1, false, false, false, null), // no permission
]

const issues = [
  { severity: 'error', stage: 'missing', code: 'E_MISSING_SYLLABUS', title: 'Missing syllabus', description: 'The course syllabus PDF was not found in the package.', location: '01-meta/', suggested_fix: 'Add syllabus.pdf to the 01-meta folder.' },
  { severity: 'error', stage: 'csv', code: 'E_METADATA_ROW', title: 'Course title is empty', description: 'The course_title cell in metadata.xlsx is blank.', location: '01-meta/metadata.xlsx', suggested_fix: 'Fill in the course title and upload again.' },
  { severity: 'warning', stage: 'naming', code: 'W_FILE_NAME', title: 'Unusual file name', description: 'Exam file name does not follow the naming guide.', location: '03-exams/Midterm final.pdf', suggested_fix: '' },
]

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

/** Routes every API call to the fake data. Returns the list of requests nobody mocked (the specs assert it stays empty). */
export async function mockApi(page: Page, scenario: Scenario): Promise<string[]> {
  const missed: string[] = []
  const org = scenario === 'super' ? { departments, curricula } : { departments: departments.filter((d) => d.id === 'd1'), curricula: curricula.filter((c) => c.id === 'c1') }
  const emptyYear = (url: URL) => url.searchParams.get('academic_year') !== '2026'

  await page.route('**/auth/api/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace('/auth/api/v1', '')
    const method = route.request().method()
    if (method !== 'GET') {
      missed.push(`${method} ${path}`)
      return json(route, { error: 'golden suite is read-only' }, 405)
    }
    if (path === '/me') return scenario === 'anonymous' ? json(route, { error: 'unauthorized' }, 401) : json(route, me[scenario])
    if (path === '/offerings/years') return json(route, { items: [2026, 2025, 2024], current: 2026 })
    if (path === '/departments') return json(route, { items: org.departments })
    if (path === '/curricula') return json(route, { items: org.curricula })
    if (path === '/offerings') {
      const dept = url.searchParams.get('department_id')
      const cur = url.searchParams.get('curriculum_id')
      const items = emptyYear(url) ? [] : offerings.filter((o) => (!dept || o.department.id === dept) && (!cur || o.curriculum.id === cur))
      return json(route, { items: scenario === 'super' ? items : items.filter((o) => o.curriculum.id === 'c1') })
    }
    if (/^\/offerings\/[^/]+\/access$/.test(path)) return json(route, { items: access })
    if (path === '/portfolios') return json(route, { items: emptyYear(url) ? [] : portfolios })
    if (path === '/submissions/s4') return json(route, { ...submission('s4', 'p4', 'invalid', 2, 1, '2026-10-02T11:45:00Z'), issues })
    if (path === '/config') return json(route, { max_upload_mb: 300, max_cover_mb: 20, max_import_mb: 5, build_timeout_minutes: 60 })
    if (path === '/config/course-template') return json(route, { source: 'custom', size_bytes: 48_213, uploaded_at: '2026-09-01T04:00:00Z', uploaded_by: 'root@example.edu' })
    if (path === '/config/institution') return json(route, { university_name: 'Example University', school_name: 'Faculty of Engineering' })
    missed.push(`${method} ${path}`)
    return json(route, { error: `unmocked ${path}` }, 404)
  })

  // Inter comes from Google Fonts; blocking it keeps the font identical whether or not the machine is online.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  return missed
}

/** Raw fixture rows, reused by the component gallery. */
export const data = { departments, curricula, offerings, access, portfolios, issues, me, D1, C1 }
