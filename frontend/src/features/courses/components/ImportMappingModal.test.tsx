import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, ref, renderApp } from '../../../test/utils'
import type { Curriculum } from '../../curricula/types'
import { ImportMappingModal } from './ImportMappingModal'

const curriculum: Curriculum = {
  id: 'cur1',
  code: 'CS',
  name: 'Computer Science',
  department: ref('d1'),
  cover: null,
  created_at: '',
  updated_at: '',
}

function setup() {
  const api = mockApi({
    'GET /templates/course-instructor-mapping.xlsx': {},
    'GET /templates/course-instructor-mapping-example.xlsx': {},
  })
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }))
  renderApp(<ImportMappingModal curriculum={curriculum} year={2026} onClose={() => {}} />)
  const input = screen.getByLabelText('Mapping file (XLSX or CSV)') as HTMLInputElement
  return { api, input }
}

describe('ImportMappingModal file types', () => {
  it('offers xlsx first in the file picker', () => {
    const { input } = setup()
    expect(input.accept.startsWith('.xlsx,.csv')).toBe(true)
  })

  it.each(['mapping.xlsx', 'mapping.CSV'])('accepts %s', async (name) => {
    const { input } = setup()
    await userEvent.setup({ applyAccept: false }).upload(input, new File(['x'], name))
    expect(await screen.findByText(name)).toBeInTheDocument()
    expect(screen.queryByText('Please choose an .xlsx or .csv file.')).not.toBeInTheDocument()
  })

  it('rejects other file types', async () => {
    const { input } = setup()
    await userEvent.setup({ applyAccept: false }).upload(input, new File(['x'], 'mapping.txt'))
    expect(await screen.findByText('Please choose an .xlsx or .csv file.')).toBeInTheDocument()
  })
})

describe('ImportMappingModal templates', () => {
  it.each([
    ['Download blank XLSX template', '/templates/course-instructor-mapping.xlsx'],
    ['Download filled-in example', '/templates/course-instructor-mapping-example.xlsx'],
  ])('%s hits %s', async (label, path) => {
    const { api } = setup()
    await userEvent.setup().click(screen.getByRole('button', { name: label }))
    await waitFor(() => expect(api.calls.some((c) => c.key === `GET ${path}`)).toBe(true))
  })
})

describe('ImportMappingModal import-only dialog', () => {
  it('has no tabs and states the target curriculum and year', () => {
    setup()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(
      screen.getByText(/Importing into Computer Science · 2026\. Courses not in the file will not be accessible\./),
    ).toBeInTheDocument()
  })
})
