import { useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Outlet, Route, Routes, useSearchParams } from 'react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { Download, Plus, Save, Trash2, Pencil } from 'lucide-react'
import '../../src/styles/index.css'
import { createQueryClient } from '../../src/app/queryClient'
import { ToastProvider } from '../../src/components/ui/Toast'
import { useToast } from '../../src/components/ui/useToast'
import { Alert } from '../../src/components/ui/Alert'
import { Badge, RoleBadge } from '../../src/components/ui/Badge'
import { Button } from '../../src/components/ui/Button'
import { Checkbox } from '../../src/components/ui/Checkbox'
import { ColumnFilterTh } from '../../src/components/ui/ColumnFilterPopover'
import { ConfirmDialog } from '../../src/components/ui/ConfirmDialog'
import { EmptyState, TableMessageRow } from '../../src/components/ui/EmptyState'
import { Field, NativeSelect, SmallLabel, TextInput } from '../../src/components/ui/Field'
import { FileDropzone } from '../../src/components/ui/FileDropzone'
import { Count, FilterToolbar } from '../../src/components/ui/FilterToolbar'
import { ActionSlot } from '../../src/components/ui/ActionSlot'
import { IconButton } from '../../src/components/ui/IconButton'
import { Modal } from '../../src/components/ui/Modal'
import { ProgressBar } from '../../src/components/ui/ProgressBar'
import { SearchableSelect } from '../../src/components/ui/SearchableSelect'
import { SearchInput } from '../../src/components/ui/SearchInput'
import { PageSpinner, Spinner } from '../../src/components/ui/Spinner'
import { StatusBadge } from '../../src/components/ui/StatusBadge'
import { SortableTh, TableCard, Th } from '../../src/components/ui/Table'
import { Tabs } from '../../src/components/ui/Tabs'
import { Tooltip } from '../../src/components/ui/Tooltip'
import { ActAsBanner } from '../../src/components/layout/ActAsBanner'
import { ActAsSwitcher } from '../../src/components/layout/ActAsSwitcher'
import { AppShell } from '../../src/components/layout/AppShell'
import { PageHeader } from '../../src/components/layout/PageHeader'
import { Sidebar } from '../../src/components/layout/Sidebar'
import { AccessLevelRadios } from '../../src/features/courses/components/AccessLevelRadios'
import { AccessSubTable } from '../../src/features/courses/components/AccessSubTable'
import { AssignUserModal } from '../../src/features/courses/components/AssignUserModal'
import { ConfirmDeleteModal } from '../../src/features/courses/components/ConfirmDeleteModal'
import { EditAccessModal } from '../../src/features/courses/components/EditAccessModal'
import { ImportMappingModal } from '../../src/features/courses/components/ImportMappingModal'
import { OfferingBanner } from '../../src/features/courses/components/OfferingBanner'
import { OfferingFormModal } from '../../src/features/courses/components/OfferingFormModal'
import { OfferingTable, type OfferingSortField } from '../../src/features/courses/components/OfferingTable'
import { CoverPreviewModal } from '../../src/features/covers/components/CoverPreviewModal'
import { CoverTable, type CoverSortField } from '../../src/features/covers/components/CoverTable'
import { UploadCoverModal } from '../../src/features/covers/components/UploadCoverModal'
import { CurriculumFormModal } from '../../src/features/curricula/components/CurriculumFormModal'
import { DepartmentFormModal } from '../../src/features/departments/components/DepartmentFormModal'
import { BulkDownloadBar } from '../../src/features/portfolios/components/BulkDownloadBar'
import { IssuesModal } from '../../src/features/portfolios/components/IssuesModal'
import { PortfolioTable, type PortfolioSortField } from '../../src/features/portfolios/components/PortfolioTable'
import { UploadPortfolioModal } from '../../src/features/portfolios/components/UploadPortfolioModal'
import { CurriculumTree } from '../../src/features/users/components/CurriculumTree'
import { UserFormModal } from '../../src/features/users/components/UserFormModal'
import { UserTable, type UserSortField } from '../../src/features/users/components/UserTable'
import { ContextBar } from '../../src/features/shared/ContextBar'
import { DeptCurriculumFilters } from '../../src/features/shared/DeptCurriculumFilters'
import { useOrgFilters } from '../../src/features/shared/useOrgFilters'
import { YearSelect } from '../../src/features/shared/YearSelect'
import type { SortState } from '../../src/lib/useSort'
import type { AccessLevel } from '../../src/features/courses/accessLevel'
import type { Me, Role, User } from '../../src/features/auth/types'
import type { Curriculum } from '../../src/features/curricula/types'
import type { Department } from '../../src/features/departments/types'
import type { Offering, AccessEntry } from '../../src/features/courses/types'
import type { PortfolioRow } from '../../src/features/portfolios/types'
import { data } from '../fixtures'

// Golden-only gallery: `?c=<Component>&s=<state>&w=<stage width>&h=<min height>`. Never part of the app build.
// Every registry key is a source file name under components/ui, components/layout or features/**/components|shared.

const noop = () => undefined
const sortOf = <F extends string>(field: F, direction: 'asc' | 'desc' = 'asc'): SortState<F> => ({ field, direction, toggle: noop })

const departments = data.departments as unknown as Department[]
const curricula = data.curricula as unknown as Curriculum[]
const offerings = data.offerings as unknown as Offering[]
const accessEntries = data.access as unknown as AccessEntry[]
const portfolios = data.portfolios as unknown as PortfolioRow[]
const meSuper = data.me.super as unknown as Me
const meAdmin = data.me.admin as unknown as Me
const meInstructor = data.me.instructor as unknown as Me
const meActAs = { ...meSuper, act_as: { available: true, real_user: null } } as Me
const meActing = {
  ...meAdmin,
  act_as: { available: true, real_user: { id: 'u-super', email: 'root@example.edu', name: 'Somchai Admin', role: 'super_admin' } },
} as Me
const users: User[] = [
  meSuper.user,
  meAdmin.user,
  meInstructor.user,
  { ...meInstructor.user, id: 'u-staff', email: 'anan@example.edu', name: 'Anan Staff', role: 'staff' as Role, department: null, curricula: curricula.slice(0, 2) },
]
const coverCurricula: Curriculum[] = curricula.map((c, i) =>
  i % 2 === 0 ? { ...c, cover: { filename: `${c.code}-cover.pdf`, size_bytes: 482_113, updated_at: '2026-09-01T04:00:00Z' } } : c,
)

const ROLE_OPTIONS = [
  { value: 'super_admin' as Role, label: 'Super admin' },
  { value: 'admin' as Role, label: 'Admin' },
  { value: 'instructor' as Role, label: 'Instructor' },
]
const DEPT_OPTIONS = departments.map((d) => ({ value: d.id, label: d.name, subtext: d.code }))

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>
}

/** Pushes a toast on mount and keeps it on screen: the golden must not race the auto-dismiss timer. */
function ToastDemo({ type }: { type: 'success' | 'error' | 'info' }) {
  const toast = useToast()
  useEffect(() => {
    const real = window.setTimeout
    window.setTimeout = ((fn: TimerHandler, ms?: number, ...rest: unknown[]) =>
      ms === 3500 || ms === 6000 ? 0 : real(fn, ms, ...rest)) as typeof window.setTimeout
    toast[type]({ success: 'Course saved.', error: 'Could not save the course.', info: 'Deleted course 2110101 - Computer Programming.' }[type])
    return () => {
      window.setTimeout = real
    }
  }, [toast, type])
  return <p className="text-sm text-gray-400">(toast is fixed at the bottom-right of the page)</p>
}

function Tabbed({ active }: { active: 'a' | 'b' }) {
  const [tab, setTab] = useState(active)
  return (
    <Tabs
      label="Demo"
      tabs={[
        { id: 'a', label: 'Single course' },
        { id: 'b', label: 'Import spreadsheet' },
      ]}
      active={tab}
      onChange={setTab}
    />
  )
}

function TreeDemo({ initial, withEmptyDept = false }: { initial: string[]; withEmptyDept?: boolean }) {
  const [value, setValue] = useState(initial)
  const depts = withEmptyDept ? [...departments, { ...departments[0], id: 'd9', code: 'ENV', name: 'Environmental Engineering', curriculum_count: 0 }] : departments
  return <CurriculumTree departments={depts} curricula={curricula} value={value} onChange={setValue} label="Curriculum access" />
}

function Radios({ level }: { level: AccessLevel }) {
  const [value, setValue] = useState(level)
  return <AccessLevelRadios name="level" value={value} onChange={setValue} />
}

function Select({ value = '', ...rest }: Partial<Parameters<typeof SearchableSelect>[0]>) {
  const [current, setCurrent] = useState(value)
  return <SearchableSelect label="Department" value={current} onChange={setCurrent} options={DEPT_OPTIONS} icon={undefined} {...rest} />
}

function WithStorage({ collapsed, children }: { collapsed: boolean; children: ReactNode }) {
  localStorage.setItem('abet.sidebar.collapsed', collapsed ? '1' : '0')
  return children
}

/** Live URL filters (dept / cur / year) so ContextBar and the filter rows behave as on the real pages. */
function Context({ me, hint }: { me: Me; hint?: ReactNode }) {
  const filters = useOrgFilters()
  const org = me.user.role === 'super_admin' ? { d: departments, c: curricula } : { d: departments.slice(0, 1), c: curricula.slice(0, 1) }
  return <ContextBar filters={filters} departments={org.d} curricula={org.c} hint={hint} />
}

function DeptCurr({ initialDept }: { initialDept: string }) {
  const [dept, setDept] = useState(initialDept)
  const [cur, setCur] = useState('')
  return (
    <DeptCurriculumFilters
      departments={departments}
      curricula={curricula}
      departmentId={dept}
      curriculumId={cur}
      onDepartmentChange={(id, keep) => {
        setDept(id)
        if (!keep) setCur('')
      }}
      onCurriculumChange={setCur}
    />
  )
}

function Year() {
  const [year, setYear] = useState<number | undefined>(2026)
  return <YearSelect value={year} years={[2026, 2025, 2024]} onChange={setYear} />
}

const offeringTable = (over: Partial<Parameters<typeof OfferingTable>[0]> = {}) => (
  <OfferingTable
    rows={offerings}
    year={2026}
    hasContext
    sort={sortOf<OfferingSortField>('id')}
    selected={[]}
    expanded={[]}
    semesters={[]}
    onSemestersChange={noop}
    onToggleSelect={noop}
    onToggleSelectAll={noop}
    onToggleExpand={noop}
    onEdit={noop}
    onAssign={noop}
    onEditAccess={noop}
    {...over}
  />
)

const portfolioTable = (over: Partial<Parameters<typeof PortfolioTable>[0]> = {}) => (
  <PortfolioTable
    rows={portfolios}
    year={2026}
    sort={sortOf<PortfolioSortField>('id')}
    selected={[]}
    semesters={[]}
    onSemestersChange={noop}
    onToggle={noop}
    onToggleAll={noop}
    onDownload={noop}
    onOpenIssues={noop}
    onUpload={noop}
    {...over}
  />
)

const coverTable = (selected: string[] = []) => (
  <CoverTable
    curricula={coverCurricula}
    sort={sortOf<CoverSortField>('code')}
    selected={selected}
    onToggle={noop}
    onToggleAll={noop}
    onPreview={noop}
    onDownload={noop}
    onUpload={noop}
    onRemove={noop}
  />
)

const userTable = (over: Partial<Parameters<typeof UserTable>[0]> = {}) => (
  <UserTable users={users} sort={sortOf<UserSortField>('name')} roles={[]} onRolesChange={noop} viewerIsAdmin={false} onEdit={noop} onClearFilters={noop} {...over} />
)

const tableDemo = (field: string, direction: 'asc' | 'desc') => {
  const sort = sortOf(field, direction)
  return (
    <TableCard>
      <thead className="bg-gray-50">
        <tr>
          <SortableTh label="Code" field="code" sort={sort} />
          <SortableTh label="Name" field="name" sort={sort} />
          <Th align="right">Action</Th>
        </tr>
      </thead>
      <tbody className="bg-white divide-y divide-gray-200">
        <tr>
          <td className="px-5 py-3 text-sm">2110101</td>
          <td className="px-5 py-3 text-sm">Computer Programming</td>
          <td className="px-5 py-3 text-right">
            <IconButton icon={Pencil} label="Edit" />
          </td>
        </tr>
        <tr>
          <td className="px-5 py-3 text-sm">2301107</td>
          <td className="px-5 py-3 text-sm">Calculus I</td>
          <td className="px-5 py-3 text-right">
            <IconButton icon={Pencil} label="Edit" />
          </td>
        </tr>
      </tbody>
    </TableCard>
  )
}

const modalBody = <p className="text-sm text-gray-700">Body text of the dialog. It explains what will happen and what the user can do next.</p>

const columnFilter = (selected: Role[]) => (
  <TableCard>
    <thead className="bg-gray-50">
      <tr>
        <SortableTh label="Name" field="name" sort={sortOf('name')} />
        <ColumnFilterTh label="Role" field="role" sort={sortOf<'name' | 'role'>('name')} options={ROLE_OPTIONS} selected={selected} onChange={noop} popoverWidth="w-56" />
      </tr>
    </thead>
  </TableCard>
)

const issuesModal = (canUpload: boolean) => (
  <IssuesModal submissionId="s4" courseCode="2110327" courseName="Algorithm Design" canUpload={canUpload} onClose={noop} onReupload={noop} />
)

const userForm = (user: User | null, me: Me) => (
  <UserFormModal user={user} me={me} departments={departments} curricula={curricula} onClose={noop} />
)

const importModal = (curriculum: Curriculum | null) => <ImportMappingModal curriculum={curriculum} year={2026} onClose={noop} />

const REGISTRY: Record<string, Record<string, () => ReactNode>> = {
  // ---------------- components/ui
  Alert: {
    error: () => <Alert>Could not save the course. The course code already exists.</Alert>,
    info: () => <Alert variant="info">Use one spreadsheet to set up a whole curriculum and year at once.</Alert>,
    warning: () => <Alert variant="warning">Select a curriculum first, then open this dialog again.</Alert>,
  },
  Badge: {
    roles: () => (
      <Row>
        {(['super_admin', 'admin', 'instructor', 'staff'] as Role[]).map((r) => (
          <RoleBadge key={r} role={r} />
        ))}
        <Badge variant="custom">CUSTOM</Badge>
      </Row>
    ),
    statuses: () => (
      <Row>
        <Badge variant="processing">Processing</Badge>
        <Badge variant="generated">Generated</Badge>
        <Badge variant="failed">Failed</Badge>
        <Badge variant="unknown-variant">Fallback</Badge>
      </Row>
    ),
    clickable: () => (
      <Badge variant="failed" onClick={noop} title="Click to view processing errors">
        Failed 2
      </Badge>
    ),
  },
  Button: {
    variants: () => (
      <Row>
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="danger">Danger</Button>
        <Button variant="dangerSoft">Danger soft</Button>
        <Button variant="dangerGhost">Danger ghost</Button>
        <Button variant="link">Link</Button>
      </Row>
    ),
    'with-icon': () => (
      <Row>
        <Button icon={Plus}>Add course</Button>
        <Button icon={Download} variant="secondary">
          Download
        </Button>
        <Button icon={Trash2} variant="danger">
          Delete
        </Button>
      </Row>
    ),
    disabled: () => (
      <Row>
        <Button disabled>Primary</Button>
        <Button variant="secondary" disabled>
          Secondary
        </Button>
        <Button variant="danger" disabled>
          Danger
        </Button>
      </Row>
    ),
    loading: () => (
      <Row>
        <Button loading>Saving</Button>
        <Button variant="secondary" loading icon={Save}>
          Saving
        </Button>
      </Row>
    ),
  },
  Checkbox: {
    states: () => (
      <Row>
        <Checkbox aria-label="unchecked" />
        <Checkbox aria-label="checked" defaultChecked />
        <Checkbox aria-label="disabled" disabled />
        <Checkbox aria-label="disabled checked" disabled defaultChecked />
      </Row>
    ),
  },
  ColumnFilterPopover: {
    closed: () => columnFilter([]),
    'with-selection': () => columnFilter(['admin', 'instructor']),
    open: () => columnFilter(['admin']),
  },
  ConfirmDialog: {
    open: () => (
      <ConfirmDialog isOpen title="Delete department" confirmLabel="Delete" onConfirm={noop} onClose={noop}>
        {modalBody}
      </ConfirmDialog>
    ),
    loading: () => (
      <ConfirmDialog isOpen title="Delete department" confirmLabel="Delete" onConfirm={noop} onClose={noop} loading>
        {modalBody}
      </ConfirmDialog>
    ),
  },
  EmptyState: {
    plain: () => <EmptyState>No matching course found</EmptyState>,
    'with-action': () => <EmptyState action={<Button variant="link">Clear filters</Button>}>No matching course found</EmptyState>,
    'table-message-row': () => (
      <TableCard>
        <tbody>
          <TableMessageRow colSpan={3}>
            <EmptyState>Nothing here yet</EmptyState>
          </TableMessageRow>
        </tbody>
      </TableCard>
    ),
  },
  Field: {
    'text-input': () => (
      <Field label="Course code">
        <TextInput defaultValue="2110101" />
      </Field>
    ),
    'with-hint': () => (
      <Field label="Email" hint="Use the university address.">
        <TextInput placeholder="name@example.edu" />
      </Field>
    ),
    select: () => (
      <Field label="Semester">
        <NativeSelect defaultValue="2">
          <option value="1">Semester 1</option>
          <option value="2">Semester 2</option>
        </NativeSelect>
      </Field>
    ),
    disabled: () => (
      <Field label="Email">
        <TextInput defaultValue="locked@example.edu" disabled />
      </Field>
    ),
    'small-label': () => <SmallLabel>Departments in scope</SmallLabel>,
  },
  FileDropzone: {
    default: () => <FileDropzone onFiles={noop} inputLabel="demo" title="Drag a file here" hint="ZIP up to 300 MB" />,
    'with-folder': () => <FileDropzone onFiles={noop} onFolder={noop} inputLabel="demo" title="Drag a file or folder here" hint="ZIP or a folder" />,
    disabled: () => <FileDropzone onFiles={noop} disabled inputLabel="demo" title="Drag a file here" hint="Disabled until a curriculum is chosen" />,
  },
  FilterToolbar: {
    plain: () => <FilterToolbar search="" onSearch={noop} placeholder="Search courses" summary={<>Showing <Count>6</Count> courses</>} filters={[]} onClearAll={noop} />,
    'with-filters': () => (
      <FilterToolbar
        search="calc"
        onSearch={noop}
        placeholder="Search courses"
        summary={<>Showing <Count>1</Count> of <Count>6</Count> courses</>}
        filters={[
          { key: 'q', label: 'Search: calc', neutral: true, onClear: noop },
          { key: 'sem', label: 'Semester 1', onClear: noop },
        ]}
        onClearAll={noop}
      />
    ),
  },
  IconButton: {
    tones: () => (
      <Row>
        <IconButton icon={Pencil} label="Edit" />
        <IconButton icon={Pencil} label="Indigo" tone="indigo" />
        <IconButton icon={Download} label="Download" tone="green" />
        <IconButton icon={Trash2} label="Delete" tone="red" />
        <IconButton icon={Pencil} label="Gray" tone="gray" />
      </Row>
    ),
    disabled: () => (
      <Row>
        <IconButton icon={Pencil} label="Edit" disabled />
        <IconButton icon={Trash2} label="Delete" tone="red" disabled />
      </Row>
    ),
  },
  Modal: {
    open: () => (
      <Modal isOpen onClose={noop} title="Dialog title" footer={<><Button variant="secondary">Cancel</Button><Button>Save</Button></>}>
        {modalBody}
      </Modal>
    ),
    wide: () => (
      <Modal isOpen onClose={noop} title="Wide dialog without footer" maxWidth="max-w-3xl">
        {modalBody}
      </Modal>
    ),
  },
  ProgressBar: {
    empty: () => <ProgressBar percent={0} label="Uploading" />,
    half: () => <ProgressBar percent={45} label="Uploading" />,
    full: () => <ProgressBar percent={100} label="Uploading" />,
  },
  SearchableSelect: {
    'closed-all': () => <Select />,
    open: () => <Select />,
    selected: () => <Select value="d1" />,
    required: () => <Select value="d1" required />,
    prominent: () => <Select value="d1" prominent required />,
    disabled: () => <Select value="d2" disabled />,
    'no-search-open': () => (
      <Select
        label="Semester"
        value="1"
        searchable={false}
        required
        options={[{ value: '1', label: 'Semester 1' }, { value: '2', label: 'Semester 2' }, { value: '3', label: 'Summer' }]}
      />
    ),
  },
  SearchInput: {
    empty: () => <SearchInput value="" onChange={noop} placeholder="Search courses" />,
    filled: () => <SearchInput value="calculus" onChange={noop} placeholder="Search courses" />,
  },
  Spinner: {
    sizes: () => (
      <Row>
        <Spinner size={14} />
        <Spinner />
        <Spinner size={32} />
      </Row>
    ),
    'page-spinner': () => <PageSpinner />,
  },
  StatusBadge: {
    'no-files': () => <StatusBadge status={null} />,
    queued: () => <StatusBadge status="queued" createdAt="2026-10-15T02:57:00Z" />,
    processing: () => <StatusBadge status="processing" createdAt="2026-10-15T02:50:00Z" />,
    generated: () => <StatusBadge status="generated" />,
    failed: () => <StatusBadge status="failed" onFailedClick={noop} />,
    'failed-with-count': () => <StatusBadge status="invalid" errorCount={3} onFailedClick={noop} />,
  },
  Table: {
    'card-with-rows': () => tableDemo('', 'asc'),
    'sorted-asc': () => tableDemo('code', 'asc'),
    'sorted-desc': () => tableDemo('name', 'desc'),
  },
  Tabs: {
    first: () => <Tabbed active="a" />,
    second: () => <Tabbed active="b" />,
  },
  Toast: {
    success: () => <ToastDemo type="success" />,
    error: () => <ToastDemo type="error" />,
    info: () => <ToastDemo type="info" />,
  },
  Tooltip: {
    hidden: () => (
      <Tooltip text="Download the generated PDF">
        <Button variant="secondary">Hover me</Button>
      </Tooltip>
    ),
    shown: () => (
      <div className="pt-8 pl-20">
        <Tooltip text="Download the generated PDF">
          <Button variant="secondary">Hover me</Button>
        </Tooltip>
      </div>
    ),
  },

  // ---------------- components/layout
  ActAsBanner: { acting: () => <ActAsBanner me={meActing} /> },
  ActAsSwitcher: {
    closed: () => <ActAsSwitcher me={meActAs} />,
    open: () => <ActAsSwitcher me={meActAs} />,
    compact: () => <ActAsSwitcher me={meActAs} compact />,
  },
  AppShell: {
    'super-admin': () => <Shell />,
    instructor: () => <Shell />,
  },
  PageHeader: {
    'title-only': () => <PageHeader title="Courses" />,
    'subtitle-and-actions': () => (
      <PageHeader title="Course Portfolios" subtitle="Upload and download portfolio packages." actions={<><Button variant="secondary" icon={Download}>Template</Button><Button icon={Plus}>Add course</Button></>} />
    ),
  },
  Sidebar: {
    'expanded-super-admin': () => <SidebarFrame me={meSuper} collapsed={false} />,
    'expanded-instructor': () => <SidebarFrame me={meInstructor} collapsed={false} />,
    collapsed: () => <SidebarFrame me={meSuper} collapsed />,
    'expanded-with-act-as': () => <SidebarFrame me={meActAs} collapsed={false} />,
  },

  // ---------------- features/courses
  AccessLevelRadios: {
    both: () => <Radios level="both" />,
    'upload-only': () => <Radios level="upload" />,
    'download-only': () => <Radios level="download" />,
  },
  AccessSubTable: {
    'with-users': () => <AccessSubTable offering={offerings[0]} onAssign={noop} onEdit={noop} />,
    empty: () => <AccessSubTable offering={{ ...offerings[0], id: 'none' }} onAssign={noop} onEdit={noop} />,
  },
  AssignUserModal: { open: () => <AssignUserModal offering={offerings[0]} entries={accessEntries.slice(0, 1)} onClose={noop} /> },
  ConfirmDeleteModal: {
    single: () => <ConfirmDeleteModal offerings={[offerings[0]]} onClose={noop} onDeleted={noop} />,
    'with-submissions': () => <ConfirmDeleteModal offerings={[{ ...offerings[0], has_submissions: true }]} onClose={noop} onDeleted={noop} />,
    bulk: () => <ConfirmDeleteModal offerings={offerings.slice(0, 3).map((o, i) => ({ ...o, has_submissions: i === 1 }))} onClose={noop} onDeleted={noop} />,
  },
  EditAccessModal: { open: () => <EditAccessModal offering={offerings[0]} entry={accessEntries[0]} onClose={noop} /> },
  ImportMappingModal: {
    empty: () => importModal(curricula[0]),
    'no-curriculum': () => importModal(null),
    'preview-ok': () => importModal(curricula[0]),
    'preview-errors': () => importModal(curricula[0]),
    'browser-error-type': () => importModal(curricula[0]),
    'confirm-step': () => importModal(curricula[0]),
  },
  OfferingBanner: { typical: () => <OfferingBanner offering={offerings[0]} /> },
  OfferingFormModal: {
    edit: () => (
      <OfferingFormModal offering={offerings[0]} departments={departments} curricula={curricula} years={[2026, 2025]} defaults={{ departmentId: 'd1', curriculumId: 'c1', year: 2026, semester: 1 }} onClose={noop} onDelete={noop} />
    ),
  },
  OfferingTable: {
    rows: () => offeringTable(),
    selected: () => offeringTable({ selected: ['o1', 'o3'] }),
    expanded: () => offeringTable({ expanded: ['o1'] }),
    'filtered-semester': () => offeringTable({ semesters: [2], rows: offerings.filter((o) => o.semester === 2) }),
    'empty-with-context': () => offeringTable({ rows: [] }),
    'empty-no-context': () => offeringTable({ rows: [], hasContext: false }),
  },

  // ---------------- features/covers
  CoverPreviewModal: { 'with-cover': () => <CoverPreviewModal curriculum={coverCurricula[0]} onClose={noop} /> },
  CoverTable: { rows: () => coverTable(), selected: () => coverTable(['c1', 'c3']) },
  UploadCoverModal: {
    'fixed-curriculum': () => <UploadCoverModal curricula={curricula} fixed={curricula[0]} onClose={noop} />,
    'choose-curriculum': () => <UploadCoverModal curricula={curricula} fixed={null} onClose={noop} />,
  },

  // ---------------- features/curricula, departments
  CurriculumFormModal: {
    new: () => <CurriculumFormModal curriculum={null} departments={departments} onClose={noop} />,
    edit: () => <CurriculumFormModal curriculum={curricula[0]} departments={departments} onClose={noop} />,
  },
  DepartmentFormModal: {
    new: () => <DepartmentFormModal department={null} onClose={noop} />,
    edit: () => <DepartmentFormModal department={departments[0]} onClose={noop} />,
  },

  // ---------------- features/portfolios
  BulkDownloadBar: {
    idle: () => <BulkDownloadBar count={3} loading={false} onDownload={noop} />,
    loading: () => <BulkDownloadBar count={3} loading onDownload={noop} />,
  },
  IssuesModal: { 'errors-and-warnings': () => issuesModal(true), 'cannot-upload': () => issuesModal(false) },
  PortfolioTable: {
    rows: () => portfolioTable(),
    selected: () => portfolioTable({ selected: ['p2', 'p3'] }),
    empty: () => portfolioTable({ rows: [] }),
  },
  UploadPortfolioModal: {
    empty: () => <UploadPortfolioModal row={portfolios[0]} onClose={noop} onUploaded={noop} />,
    'file-chosen': () => <UploadPortfolioModal row={portfolios[0]} onClose={noop} onUploaded={noop} />,
  },

  // ---------------- features/users
  ActionSlot: {
    'in-row': () => (
      <Row>
        <IconButton icon={Download} label="Download" tone="green" />
        <ActionSlot />
        <IconButton icon={Trash2} label="Delete" tone="red" />
      </Row>
    ),
  },
  CurriculumTree: {
    empty: () => <TreeDemo initial={[]} />,
    'with-selection': () => <TreeDemo initial={['c1', 'c2', 'c3']} />,
    'dept-without-curricula': () => <TreeDemo initial={['c1']} withEmptyDept />,
    'all-unticked-hint': () => <TreeDemo initial={['c1', 'c2']} />,
    filtered: () => <TreeDemo initial={['c1']} />,
  },
  UserFormModal: {
    'new-as-super-admin': () => userForm(null, meSuper),
    'edit-instructor': () => userForm(meInstructor.user, meSuper),
    'edit-admin-scope': () => userForm(meAdmin.user, meSuper),
    'new-as-admin': () => userForm(null, meAdmin),
    'new-admin-role-as-super': () => userForm(null, meSuper),
    'new-staff-two-departments': () => userForm(null, meSuper),
    'new-staff-department-changed': () => userForm(null, meSuper),
    'edit-staff-as-admin-outside-scope': () => (
      <UserFormModal
        user={{ ...users[3], curricula: [curricula[0], curricula[2], curricula[3]] }}
        me={meAdmin}
        departments={departments.filter((d) => d.id === 'd1')}
        curricula={curricula.filter((c) => c.id === 'c1')}
        onClose={noop}
      />
    ),
  },
  UserTable: {
    rows: () => userTable(),
    empty: () => userTable({ users: [] }),
    'viewer-is-admin': () => userTable({ viewerIsAdmin: true, roles: ['instructor'] }),
  },

  // ---------------- features/shared
  ContextBar: {
    'super-admin': () => <Context me={meSuper} />,
    'admin-single-curriculum': () => <Context me={meAdmin} />,
    'with-selection-and-hint': () => <Context me={meSuper} hint="Importing a spreadsheet of courses needs one curriculum chosen." />,
  },
  DeptCurriculumFilters: {
    'none-selected': () => <DeptCurr initialDept="" />,
    'department-selected': () => <DeptCurr initialDept="d1" />,
  },
  YearSelect: { closed: () => <Year />, open: () => <Year /> },
}

function SidebarFrame({ me, collapsed }: { me: Me; collapsed: boolean }) {
  return (
    <WithStorage collapsed={collapsed}>
      <div className="flex h-[720px] bg-gray-50">
        <Sidebar me={me} />
      </div>
    </WithStorage>
  )
}

/** The real AppShell needs a router and `GET /me`; the scenario comes from the `s` param (the mock decides who `me` is). */
function Shell() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="*" element={<div className="p-8"><PageHeader title="Courses" subtitle="Page content goes here." /><Outlet /></div>} />
      </Route>
    </Routes>
  )
}

function Gallery() {
  const [params] = useSearchParams()
  const name = params.get('c') ?? ''
  const state = params.get('s') ?? ''
  const render = REGISTRY[name]?.[state]
  const width = Number(params.get('w')) || 720
  const minHeight = Number(params.get('h')) || 0
  if (!render) return <p id="gallery-error">Unknown gallery entry: {name} / {state}</p>
  if (name === 'AppShell') return <div id="stage">{render()}</div>
  return (
    <div id="stage" style={{
        width, minHeight, padding: 24, boxSizing: 'border-box', background: '#f9fafb', maxWidth: '100vw',
        ...(params.get('end') ? { display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' } : {}),
      }}>
      {render()}
    </div>
  )
}

const queryClient = createQueryClient(noop)

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <ToastProvider>
      <BrowserRouter>
        <Gallery />
      </BrowserRouter>
    </ToastProvider>
  </QueryClientProvider>,
)
