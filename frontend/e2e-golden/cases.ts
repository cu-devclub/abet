import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'

/** One golden image = one case. `component` is the source file name (without .tsx); `state` names the image. */
export interface Case {
  component: string
  state: string
  /** What to photograph: the padded wrapper (default), the open dialog, the whole page, or any CSS selector. */
  shot?: 'stage' | 'dialog' | 'page' | string
  /** Stage width in px on desktop (default 720). */
  w?: number
  /** Stage min-height in px, for popovers that open below the component. */
  h?: number
  /** Also take a phone-sized (390 px) image, named `<state>-phone`. */
  phone?: boolean
  /** Interaction before the screenshot (open a popover, pick a file, hover). */
  act?: (page: Page) => Promise<void>
  /** Put the component at the bottom of the stage (for popovers that open upwards). */
  end?: boolean
  /** The state shows a spinner on purpose (skips the "nothing is loading" wait). */
  spin?: boolean
}

const click = (name: string | RegExp) => (page: Page) => page.getByRole('button', { name }).first().click()
const hover = (text: string) => (page: Page) => page.getByText(text).first().hover()

const pickMapping = (page: Page) =>
  page.getByLabel('Mapping file (XLSX or CSV)').setInputFiles({ name: 'mapping.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('golden') })
const pickPortfolio = (page: Page) =>
  page.getByLabel('Portfolio .zip (folder)').setInputFiles(fileURLToPath(new URL('./course-folder', import.meta.url)))

const badMapping = (page: Page) =>
  page.getByLabel('Mapping file (XLSX or CSV)').setInputFiles({ name: 'mapping.txt', mimeType: 'text/plain', buffer: Buffer.from('golden') })
const confirmImport = async (page: Page) => {
  await pickMapping(page)
  await page.getByRole('button', { name: 'Import courses and permissions' }).click()
}
const tickDept = (...codes: string[]) => async (page: Page) => {
  for (const c of codes) await page.getByLabel(`Department ${c}`, { exact: true }).check()
}

const S = (component: string, states: string[], rest: Partial<Case> = {}): Case[] => states.map((state) => ({ component, state, ...rest }))

export const CASES: Case[] = [
  // ---- components/ui
  ...S('ActionSlot', ['in-row']),
  ...S('Alert', ['error', 'info', 'warning']),
  ...S('Badge', ['roles', 'statuses', 'clickable']),
  ...S('Button', ['variants', 'with-icon', 'disabled']),
  { component: 'Button', state: 'loading', spin: true },
  ...S('Checkbox', ['states']),
  { component: 'ColumnFilterPopover', state: 'closed', w: 760 },
  { component: 'ColumnFilterPopover', state: 'with-selection', w: 760 },
  { component: 'ColumnFilterPopover', state: 'open', w: 760, h: 360, act: click('Filter by Role') },
  { component: 'ConfirmDialog', state: 'open', shot: 'dialog' },
  { component: 'ConfirmDialog', state: 'loading', shot: 'dialog', spin: true },
  ...S('EmptyState', ['plain', 'with-action', 'table-message-row']),
  ...S('Field', ['text-input', 'with-hint', 'select', 'disabled', 'small-label'], { w: 420 }),
  ...S('FileDropzone', ['default', 'with-folder', 'disabled'], { w: 520 }),
  ...S('FilterToolbar', ['plain', 'with-filters'], { w: 760, phone: true }),
  ...S('IconButton', ['tones', 'disabled']),
  ...S('Modal', ['open', 'wide'], { shot: 'dialog' }),
  ...S('ProgressBar', ['empty', 'half', 'full'], { w: 420 }),
  { component: 'SearchableSelect', state: 'closed-all', w: 360 },
  { component: 'SearchableSelect', state: 'open', w: 360, h: 380, act: click(/Department/) },
  { component: 'SearchableSelect', state: 'selected', w: 360 },
  { component: 'SearchableSelect', state: 'required', w: 360 },
  { component: 'SearchableSelect', state: 'prominent', w: 420 },
  { component: 'SearchableSelect', state: 'disabled', w: 360 },
  { component: 'SearchableSelect', state: 'no-search-open', w: 360, h: 220, act: click(/Semester/) },
  ...S('SearchInput', ['empty', 'filled'], { w: 420 }),
  ...S('Spinner', ['sizes', 'page-spinner'], { spin: true }),
  ...S('StatusBadge', ['no-files', 'generated', 'failed', 'failed-with-count']),
  ...S('StatusBadge', ['queued', 'processing'], { spin: true }),
  ...S('Table', ['card-with-rows', 'sorted-asc', 'sorted-desc'], { w: 640 }),
  ...S('Tabs', ['first', 'second'], { w: 480 }),
  ...S('Toast', ['success', 'error', 'info'], { shot: '.fixed.bottom-6' }),
  { component: 'Tooltip', state: 'hidden', h: 90 },
  { component: 'Tooltip', state: 'shown', h: 90, act: hover('Hover me') },

  // ---- components/layout
  ...S('ActAsBanner', ['acting'], { w: 1000, phone: true }),
  { component: 'ActAsSwitcher', state: 'closed', w: 360 },
  { component: 'ActAsSwitcher', state: 'open', w: 420, h: 560, end: true, act: click(/Switch role/) },
  { component: 'ActAsSwitcher', state: 'compact', w: 200 },
  ...S('AppShell', ['super-admin', 'instructor'], { shot: 'page', phone: true }),
  ...S('PageHeader', ['title-only', 'subtitle-and-actions'], { w: 900, phone: true }),
  ...S('Sidebar', ['expanded-super-admin', 'expanded-instructor', 'collapsed', 'expanded-with-act-as'], { w: 280, h: 760 }),

  // ---- features/courses
  ...S('AccessLevelRadios', ['both', 'upload-only', 'download-only'], { w: 520 }),
  ...S('AccessSubTable', ['with-users', 'empty'], { w: 1000 }),
  { component: 'AssignUserModal', state: 'open', shot: 'dialog' },
  ...S('ConfirmDeleteModal', ['single', 'with-submissions', 'bulk'], { shot: 'dialog' }),
  ...S('EditAccessModal', ['open'], { shot: 'dialog' }),
  { component: 'ImportMappingModal', state: 'empty', shot: 'dialog' },
  { component: 'ImportMappingModal', state: 'no-curriculum', shot: 'dialog' },
  { component: 'ImportMappingModal', state: 'preview-ok', shot: 'dialog', act: pickMapping },
  { component: 'ImportMappingModal', state: 'preview-errors', shot: 'dialog', act: pickMapping },
  { component: 'ImportMappingModal', state: 'browser-error-type', shot: 'dialog', act: badMapping },
  { component: 'ImportMappingModal', state: 'confirm-step', shot: 'dialog', act: confirmImport },
  ...S('OfferingBanner', ['typical'], { w: 760, phone: true }),
  ...S('OfferingFormModal', ['edit'], { shot: 'dialog' }),
  { component: 'OfferingTable', state: 'rows', w: 1100, phone: true },
  ...S('OfferingTable', ['selected', 'expanded', 'filtered-semester', 'empty-with-context', 'empty-no-context'], { w: 1100 }),

  // ---- features/covers
  ...S('CoverPreviewModal', ['with-cover'], { shot: 'dialog' }),
  ...S('CoverTable', ['rows', 'selected'], { w: 1100 }),
  ...S('UploadCoverModal', ['fixed-curriculum', 'choose-curriculum'], { shot: 'dialog' }),

  // ---- features/curricula, departments
  ...S('CurriculumFormModal', ['new', 'edit'], { shot: 'dialog' }),
  ...S('DepartmentFormModal', ['new', 'edit'], { shot: 'dialog' }),

  // ---- features/portfolios
  { component: 'BulkDownloadBar', state: 'idle' },
  { component: 'BulkDownloadBar', state: 'loading', spin: true },
  ...S('IssuesModal', ['errors-and-warnings', 'cannot-upload'], { shot: 'dialog' }),
  { component: 'PortfolioTable', state: 'rows', w: 1100, phone: true },
  ...S('PortfolioTable', ['selected', 'empty'], { w: 1100 }),
  { component: 'UploadPortfolioModal', state: 'empty', shot: 'dialog' },
  { component: 'UploadPortfolioModal', state: 'file-chosen', shot: 'dialog', act: pickPortfolio },

  // ---- features/users
  ...S('CurriculumTree', ['empty', 'with-selection'], { w: 520 }),
  { component: 'CurriculumTree', state: 'dept-without-curricula', w: 520 },
  {
    component: 'CurriculumTree',
    state: 'all-unticked-hint',
    w: 520,
    act: async (page) => {
      await page.getByLabel('Curriculum CPE-2022', { exact: true }).uncheck()
      await page.getByLabel('Curriculum CPE-2018', { exact: true }).uncheck()
    },
  },
  { component: 'CurriculumTree', state: 'filtered', w: 520, act: (page) => page.getByLabel('Curriculum access: filter').fill('electrical') },
  { component: 'UserFormModal', state: 'new-admin-role-as-super', shot: 'dialog', act: (page) => page.getByLabel('Role', { exact: true }).selectOption('admin') },
  { component: 'UserFormModal', state: 'new-staff-two-departments', shot: 'dialog', act: tickDept('CPE', 'EE') },
  {
    component: 'UserFormModal',
    state: 'new-staff-department-changed',
    shot: 'dialog',
    act: async (page) => {
      await tickDept('CPE', 'EE')(page)
      await page.getByLabel('Department', { exact: true }).selectOption({ label: 'Civil Engineering' })
    },
  },
  { component: 'UserFormModal', state: 'edit-staff-as-admin-outside-scope', shot: 'dialog' },
  ...S('UserFormModal', ['new-as-super-admin', 'edit-instructor', 'edit-admin-scope', 'new-as-admin'], { shot: 'dialog' }),
  ...S('UserTable', ['rows', 'empty', 'viewer-is-admin'], { w: 1100 }),

  // ---- features/shared
  ...S('ContextBar', ['super-admin', 'admin-single-curriculum', 'with-selection-and-hint'], { w: 1000, phone: true }),
  ...S('DeptCurriculumFilters', ['none-selected', 'department-selected'], { w: 700, phone: true }),
  { component: 'YearSelect', state: 'closed', w: 280 },
  { component: 'YearSelect', state: 'open', w: 280, h: 240, act: click(/Year/) },
]
