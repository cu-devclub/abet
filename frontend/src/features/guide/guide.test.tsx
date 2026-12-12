import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { makeMe, mockApi, renderApp } from '../../test/utils'
import type { Role } from '../auth/types'
import { canSee, findGuide, guidesFor, issueCategoriesFor, issuesFor, matchesIssue, referenceFor } from './access'
import { GUIDES, ISSUES } from './content'
import { GuideDetailPage } from './GuideDetailPage'
import { GuideLayout } from './GuideLayout'
import { GuideListPage } from './GuideListPage'
import { ReferencePage } from './ReferencePage'
import { TroubleshootingPage } from './TroubleshootingPage'

const slugs = (role: Role) => guidesFor(role).map((g) => g.slug)

const SUPER = ['create-department-curriculum', 'set-institution-names', 'add-curriculum-admin']
const ADMIN = ['add-staff', 'upload-cover', 'import-courses', 'adjust-access']
const INSTRUCTOR = ['find-course', 'upload-course-folder']
const STAFF = ['download-portfolios']

describe('guide role filtering', () => {
  it('shows every guide to super admins, in journey order', () => {
    expect(slugs('super_admin')).toEqual([...SUPER, ...ADMIN, ...INSTRUCTOR, ...STAFF])
  })

  it('hides the super admin guides from admins', () => {
    expect(slugs('admin')).toEqual([...ADMIN, ...INSTRUCTOR, ...STAFF])
  })

  it('gives instructors their own guides plus the staff download guide', () => {
    expect(slugs('instructor')).toEqual([...INSTRUCTOR, ...STAFF])
  })

  it('gives staff only the download guide', () => {
    expect(slugs('staff')).toEqual(STAFF)
  })

  it('looks a guide up only when the role may see it', () => {
    expect(findGuide('admin', 'import-courses')).toBeDefined()
    expect(findGuide('admin', 'add-curriculum-admin')).toBeUndefined()
    expect(findGuide('staff', 'upload-course-folder')).toBeUndefined()
    expect(findGuide('super_admin', 'nope')).toBeUndefined()
  })

  it('filters troubleshooting the same way', () => {
    const ids = (role: Role) => issuesFor(role).map((i) => i.id)
    expect(ids('staff')).toContain('access-denied')
    expect(ids('staff')).not.toContain('failed')
    expect(ids('instructor')).toContain('failed')
    expect(ids('instructor')).not.toContain('import-errors')
    expect(ids('admin')).toContain('import-errors')
    expect(ids('admin')).not.toContain('cannot-delete-org')
    expect(ids('super_admin')).toHaveLength(ISSUES.length)
  })

  it('canSee follows staff < instructor < admin < super admin', () => {
    expect(canSee('staff', 'staff')).toBe(true)
    expect(canSee('staff', 'instructor')).toBe(false)
    expect(canSee('instructor', 'staff')).toBe(true)
    expect(canSee('instructor', 'admin')).toBe(false)
    expect(canSee('admin', 'super_admin')).toBe(false)
    expect(canSee('super_admin', 'admin')).toBe(true)
  })
})

describe('guide content', () => {
  it('has unique slugs and every step has a title', () => {
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(GUIDES.length)
    for (const guide of GUIDES) {
      expect(guide.steps.length).toBeGreaterThan(0)
      for (const step of guide.steps) expect(step.title).not.toBe('')
    }
  })

  it('points every screenshot at a webp under /guide/', () => {
    const images = [...GUIDES.flatMap((g) => g.steps.map((s) => s.image)), ...ISSUES.map((i) => i.image)].filter(Boolean)
    expect(images.length).toBeGreaterThan(0)
    for (const image of images) expect(image).toMatch(/^\/guide\/[a-z0-9-]+\.webp$/)
  })

  it('has unique issue ids', () => {
    expect(new Set(ISSUES.map((i) => i.id)).size).toBe(ISSUES.length)
  })
})

function renderGuide(role: Role, route: string) {
  mockApi({ 'GET /me': makeMe(role) })
  return renderApp(
    <Routes>
      <Route path="/guide" element={<GuideLayout />}>
        <Route index element={<GuideListPage />} />
        <Route path="troubleshooting" element={<TroubleshootingPage />} />
        <Route path="reference" element={<ReferencePage />} />
      </Route>
      <Route path="/guide/:slug" element={<GuideDetailPage />} />
    </Routes>,
    route,
  )
}

describe('guide pages', () => {
  it('lists the guides of the role, grouped', async () => {
    renderGuide('instructor', '/guide')
    expect(await screen.findByRole('link', { name: /Upload a course folder/ })).toHaveAttribute(
      'href',
      '/guide/upload-course-folder',
    )
    expect(screen.getByRole('heading', { name: 'Teach a course' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Collect portfolios' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Set up the system' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Import courses/ })).not.toBeInTheDocument()
  })

  it('switches to Troubleshooting', async () => {
    const user = userEvent.setup()
    renderGuide('admin', '/guide')
    await user.click(await screen.findByRole('tab', { name: 'Troubleshooting' }))
    expect(await screen.findByText('N errors found: fix the file and choose it again')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Troubleshooting' })).toHaveAttribute('aria-selected', 'true')
  })

  it('opens a guide with numbered steps and lazy screenshots', async () => {
    renderGuide('staff', '/guide/download-portfolios')
    expect(await screen.findByRole('heading', { name: 'Download portfolio PDFs' })).toBeInTheDocument()
    const image = screen.getAllByRole('img')[0]
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('alt', expect.stringContaining('Download portfolio PDFs'))
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('sends a guide written for a higher role back to the list', async () => {
    renderGuide('staff', '/guide/import-courses')
    expect(await screen.findByRole('heading', { name: 'User Guide' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Download portfolio PDFs/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Import courses' })).not.toBeInTheDocument()
  })

  it('switches to Reference and shows only the sections of the role', async () => {
    const user = userEvent.setup()
    renderGuide('instructor', '/guide')
    await user.click(await screen.findByRole('tab', { name: 'Reference' }))
    expect(await screen.findByRole('heading', { name: 'Course folder names' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Who sees which page' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Glossary' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Course permissions' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Reference' })).toHaveAttribute('aria-selected', 'true')
  })
})

describe('reference filtering', () => {
  const ids = (role: Role) => referenceFor(role).map((r) => r.id)

  it('shows pages and glossary to everyone', () => {
    for (const role of ['staff', 'instructor', 'admin', 'super_admin'] as const) {
      expect(ids(role)).toContain('pages')
      expect(ids(role)).toContain('glossary')
    }
  })

  it('shows folder names and metadata sheets from instructors up, permissions from admins up', () => {
    expect(ids('staff')).toEqual(['pages', 'glossary'])
    expect(ids('instructor')).toEqual(['pages', 'folders', 'metadata', 'glossary'])
    expect(ids('admin')).toEqual(['pages', 'permissions', 'folders', 'metadata', 'glossary'])
    expect(ids('super_admin')).toEqual(ids('admin'))
  })

  it('names the sidebar pages as the app does', () => {
    const pages = referenceFor('staff')[0].table!.rows.map((r) => r[0])
    expect(pages).toEqual([
      'Course Portfolios',
      'Course Management',
      'Cover Page',
      'Users Management',
      'Departments',
      'Curriculums',
      'System Config',
      'User Guide',
    ])
  })
})

describe('troubleshooting search', () => {
  const titles = (role: Role, query: string) => issueCategoriesFor(role, query).flatMap((c) => c.issues.map((i) => i.id))

  it('returns everything for an empty query', () => {
    expect(titles('super_admin', '  ')).toHaveLength(ISSUES.length)
  })

  it('matches by title, ignoring case', () => {
    expect(titles('admin', 'GREYED OUT')).toEqual(['import-disabled'])
  })

  it('matches by error code and keyword', () => {
    expect(titles('instructor', 'asSESSMENT_sum')).toEqual(['code-metadata'])
    expect(titles('instructor', 'ZIP_ROOT')).toEqual(['code-structure'])
    expect(titles('admin', 'amber')).toEqual(['no-instructors'])
  })

  it('requires every word to match', () => {
    expect(
      matchesIssue(
        ISSUES.find((i) => i.id === 'cover-old')!,
        'cover regenerate',
      ),
    ).toBe(true)
    expect(
      matchesIssue(
        ISSUES.find((i) => i.id === 'cover-old')!,
        'cover zebra',
      ),
    ).toBe(false)
  })

  it('only searches what the role can see', () => {
    expect(titles('staff', 'ZIP_ROOT')).toEqual([])
    expect(titles('instructor', 'import')).not.toContain('import-errors')
    expect(titles('admin', 'import')).toContain('import-errors')
  })

  it('filters live, hides empty categories and shows an empty state', async () => {
    const user = userEvent.setup()
    renderGuide('admin', '/guide/troubleshooting')
    const box = await screen.findByRole('textbox', { name: /Search problems/ })
    expect(screen.getByRole('heading', { name: 'Covers' })).toBeInTheDocument()

    await user.type(box, 'BUILD_TIMEOUT')
    expect(screen.getByText(/BUILD_FAILED, BUILD_VALIDATION/)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Covers' })).not.toBeInTheDocument()

    await user.clear(box)
    await user.type(box, 'qqqq')
    expect(screen.getByText('No matching problems')).toBeInTheDocument()
  })
})
