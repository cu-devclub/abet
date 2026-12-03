import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ContextBar } from './ContextBar'
import type { OrgFilters } from './useOrgFilters'
import type { Curriculum } from '../curricula/types'
import type { Department } from '../departments/types'

const dept = (id: string) => ({ id, name: `Dept ${id}`, code: id }) as unknown as Department
const cur = (id: string, d: string) => ({ id, name: `Cur ${id}`, code: id, department: { id: d } }) as unknown as Curriculum

function filters(over: Partial<OrgFilters> = {}) {
  return { departmentId: '', curriculumId: '', year: 2026, years: [2026], setDepartment: vi.fn(), setCurriculum: vi.fn(), setYear: vi.fn(), ...over } as unknown as OrgFilters
}

describe('ContextBar single choice', () => {
  it('pre-selects the only department and curriculum', () => {
    const f = filters()
    render(<ContextBar filters={f} departments={[dept('d1')]} curricula={[cur('c1', 'd1')]} />)
    expect(f.setDepartment).toHaveBeenCalledWith('d1', true)
    expect(f.setCurriculum).toHaveBeenCalledWith('c1')
  })

  it('leaves the choice open when there are several', () => {
    const f = filters()
    render(<ContextBar filters={f} departments={[dept('d1'), dept('d2')]} curricula={[cur('c1', 'd1'), cur('c2', 'd2')]} />)
    expect(f.setDepartment).not.toHaveBeenCalled()
    expect(f.setCurriculum).not.toHaveBeenCalled()
    expect(screen.getByText('Select a curriculum…')).toBeTruthy()
  })
})
