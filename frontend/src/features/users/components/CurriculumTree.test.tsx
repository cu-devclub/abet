import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Curriculum } from '../../curricula/types'
import type { Department } from '../../departments/types'
import { CurriculumTree } from './CurriculumTree'

const ref = (id: string, code: string) => ({ id, code, name: `${code} name` })
const dept = (id: string, code: string) =>
  ({ ...ref(id, code), curriculum_count: 0, created_at: '', updated_at: '' }) as Department
const curr = (id: string, code: string, d: string, dc: string) =>
  ({ ...ref(id, code), department: ref(d, dc), cover: null, created_at: '', updated_at: '' }) as Curriculum

const departments = [dept('d-mcs', 'MCS'), dept('d-chem', 'CHEM'), dept('d-stat', 'STAT')]
const curricula = [
  curr('c-cs', 'CS-B', 'd-mcs', 'MCS'),
  curr('c-math', 'MATH-B', 'd-mcs', 'MCS'),
  curr('c-chem', 'CHEM-B', 'd-chem', 'CHEM'),
]

let latest: string[] = []
function Harness({ initial = [] as string[] }) {
  const [value, setValue] = useState(initial)
  latest = value
  return <CurriculumTree label="Scope" departments={departments} curricula={curricula} value={value} onChange={setValue} />
}

describe('CurriculumTree', () => {
  it('lists departments by code and hides curricula until the department is ticked', () => {
    render(<Harness />)
    const rows = screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))
    expect(rows).toEqual(['Department CHEM', 'Department MCS', 'Department STAT'])
  })

  it('ticking a department ticks all of its curricula; unticking one keeps the department ticked', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Department MCS' }))
    expect(latest).toEqual(['c-cs', 'c-math'])
    expect(screen.getByText('2 / 2')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Curriculum CS-B' }))
    expect(latest).toEqual(['c-math'])
    expect(screen.getByRole('checkbox', { name: 'Department MCS' })).toBeChecked()
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
  })

  it('warns when a ticked department has no curriculum selected, and unticking the department clears them', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Department CHEM' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Curriculum CHEM-B' }))
    expect(screen.getByText(/this department will not be saved/i)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Department MCS' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Department MCS' }))
    expect(latest).toEqual([])
    expect(screen.queryByRole('checkbox', { name: 'Curriculum CS-B' })).not.toBeInTheDocument()
  })

  it('lists curricula of several departments as chips and removes one with its x', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Department MCS' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Department CHEM' }))
    expect(latest).toEqual(['c-cs', 'c-math', 'c-chem'])
    await userEvent.click(screen.getByRole('button', { name: 'Remove MATH-B' }))
    expect(latest).toEqual(['c-cs', 'c-chem'])
  })

  it('opens the departments of the saved curricula and disables a department without curricula', () => {
    render(<Harness initial={['c-chem']} />)
    expect(screen.getByRole('checkbox', { name: 'Department CHEM' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Department MCS' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Department STAT' })).toBeDisabled()
    expect(screen.getByText('No curricula yet')).toBeInTheDocument()
  })

  it('filters by department or curriculum code', async () => {
    render(<Harness />)
    await userEvent.type(screen.getByRole('searchbox'), 'math')
    expect(screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))).toEqual(['Department MCS'])
  })
})
