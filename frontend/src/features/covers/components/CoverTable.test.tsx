import { render, screen, within } from '@testing-library/react'
import type { Curriculum } from '../../curricula/types'
import { CoverTable } from './CoverTable'

const ref = (id: string, code = id.toUpperCase()) => ({ id, code, name: `${id} name` })
const withCover = {
  ...ref('c1'),
  department: ref('d1'),
  cover: { filename: 'Computer-Science-Curriculum-Cover-2026-final.pdf', size_bytes: 10, updated_at: '2026-12-09T10:00:00Z' },
  created_at: '',
  updated_at: '',
} as Curriculum
const noCover = { ...ref('c2'), department: ref('d1'), cover: null, created_at: '', updated_at: '' } as Curriculum

function renderTable() {
  const noop = () => {}
  return render(
    <table>
      <CoverTable
        curricula={[withCover, noCover]}
        sort={{ field: 'name', direction: 'asc', toggle: noop }}
        selected={[]}
        onToggle={noop}
        onToggleAll={noop}
        onPreview={noop}
        onDownload={noop}
        onUpload={noop}
        onRemove={noop}
      />
    </table>,
  )
}

describe('CoverTable', () => {
  it('orders the columns Department, Curriculum, Cover PDF, Updated Time, Actions', () => {
    renderTable()
    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent?.trim())
    expect(headers.slice(1)).toEqual(['Department', 'Curriculum', 'Cover PDF', 'Updated Time', 'Actions'])
  })

  it('shows Preview, Upload, Download, Remove in fixed slots', () => {
    renderTable()
    const rows = screen.getAllByRole('row').slice(1)
    const labels = (row: HTMLElement) =>
      within(row)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label'))
    expect(labels(rows[0]!)).toEqual(['Preview Cover PDF', 'Replace Cover PDF', 'Download PDF', 'Remove Cover'])
    expect(labels(rows[1]!)).toEqual(['Upload Cover PDF'])
    // the empty rows keep four slots in the actions cell: Upload is the 2nd slot in both rows
    const slots = (row: HTMLElement) => Array.from(row.querySelector('td:last-child > div')!.children)
    expect(slots(rows[0]!)).toHaveLength(4)
    expect(slots(rows[1]!)).toHaveLength(4)
    expect(slots(rows[1]!)[1]!.getAttribute('aria-label')).toBe('Upload Cover PDF')
  })

  it('shortens long file names in the middle and keeps the full name in the title', () => {
    renderTable()
    const name = screen.getByText('Computer-Scien…26-final.pdf')
    expect(name).toHaveAttribute('title', 'Computer-Science-Curriculum-Cover-2026-final.pdf')
  })
})
