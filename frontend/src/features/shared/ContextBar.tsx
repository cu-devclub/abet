import { useEffect, type ReactNode } from 'react'
import { Building2, CalendarDays, GraduationCap } from 'lucide-react'
import { SearchableSelect } from '../../components/ui/SearchableSelect'
import type { Curriculum } from '../curricula/types'
import type { Department } from '../departments/types'
import type { OrgFilters } from './useOrgFilters'

interface ContextBarProps {
  filters: OrgFilters
  departments: Department[]
  curricula: Curriculum[]
  /** Extra guidance shown under the selectors. */
  hint?: ReactNode
  /** Show only the department selector (Users page). */
  departmentOnly?: boolean
}

function Caption({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span id={id} className="block text-[11px] font-bold uppercase tracking-wider text-indigo-800/80 mb-1">
      {children}
    </span>
  )
}

/** "Department · Curriculum · Year" line for the current selection. */
export function SelectionLine({ filters, departments, curricula }: Omit<ContextBarProps, 'hint'>) {
  const department = departments.find((d) => d.id === filters.departmentId)
  const curriculum = curricula.find((c) => c.id === filters.curriculumId)
  return (
    <strong className="text-base text-indigo-900">
      {department?.name ?? 'All departments'} · {curriculum?.name ?? 'All curricula'} · {filters.year ?? '…'}
    </strong>
  )
}

/** The page's main scope: department, curriculum and academic year, framed apart from the table filters. */
export function ContextBar({ filters, departments, curricula, hint, departmentOnly = false }: ContextBarProps) {
  const { departmentId, curriculumId, year } = filters
  const curriculum = curricula.find((c) => c.id === curriculumId)
  const visibleCurricula = departmentId ? curricula.filter((c) => c.department.id === departmentId) : curricula

  const onlyDepartment = departments.length === 1 ? departments[0].id : ''
  const onlyCurriculum = !departmentOnly && visibleCurricula.length === 1 ? visibleCurricula[0].id : ''

  // A single choice is pre-selected; there is no "All" option (user requests 2026-11-24, 2026-12-03).
  useEffect(() => {
    if (onlyDepartment && !departmentId) filters.setDepartment(onlyDepartment, true)
    if (onlyCurriculum && !curriculumId) filters.setCurriculum(onlyCurriculum)
  }, [onlyDepartment, onlyCurriculum, departmentId, curriculumId, filters])

  const changeDepartment = (id: string) => filters.setDepartment(id, !id || curriculum?.department.id === id)

  return (
    <section
      aria-label="Department, curriculum and academic year"
      className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="min-w-0">
          <Caption id="ctx-dept">Department</Caption>
          <SearchableSelect
            prominent
            label="Department"
            value={departmentId}
            onChange={changeDepartment}
            options={departments.map((d) => ({
              value: d.id,
              label: d.name,
              subtext: d.code,
            }))}
            allLabel="Select a department…"
            required
            icon={Building2}
          />
        </div>
        {!departmentOnly && (
          <>
            <div className="min-w-0">
              <Caption id="ctx-cur">Curriculum</Caption>
              <SearchableSelect
                prominent
                label="Curriculum"
                value={curriculumId}
                onChange={filters.setCurriculum}
                options={visibleCurricula.map((c) => ({
                  value: c.id,
                  label: c.name,
                  subtext: c.code,
                }))}
                allLabel="Select a curriculum…"
                required
                icon={GraduationCap}
              />
            </div>
            <div className="min-w-0">
              <Caption id="ctx-year">Academic year</Caption>
              <SearchableSelect
                prominent
                required
                label="Academic year"
                value={year === undefined ? '' : String(year)}
                onChange={(next) => filters.setYear(Number(next))}
                options={(year !== undefined && !filters.years.includes(year) ? [year, ...filters.years] : filters.years).map(
                  (y) => ({
                    value: String(y),
                    label: String(y),
                  }),
                )}
                allLabel="…"
                icon={CalendarDays}
                searchable={filters.years.length > 8}
              />
            </div>
          </>
        )}
      </div>
      {hint && <p className="text-xs text-indigo-800">{hint}</p>}
    </section>
  )
}
