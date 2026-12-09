import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ref, renderApp } from '../../../test/utils'
import type { Curriculum } from '../../curricula/types'
import type { ImportPlan } from '../types'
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

const plan: ImportPlan = {
  applied: false,
  summary: {
    rows: 1,
    courses_create: 0,
    courses_update: 0,
    courses_keep: 1,
    courses_delete: 2,
    courses_kept_with_uploads: 1,
    access_add: 0,
    access_update: 0,
    access_remove: 3,
    users_create: 0,
    users_role_raised: 0,
  },
  courses: [],
  access: [],
  users: [],
  errors: [],
} as unknown as ImportPlan

const applyMutate = vi.fn()

vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  usePreviewImport: () => ({
    isPending: false,
    mutate: (_req: unknown, opts: { onSuccess: (p: ImportPlan) => void }) => opts.onSuccess(plan),
  }),
  useApplyImport: () => ({ isPending: false, mutate: applyMutate }),
}))

describe('ImportMappingModal confirm step', () => {
  it('shows the data-loss warning and applies only after confirming', async () => {
    renderApp(<ImportMappingModal curriculum={curriculum} year={2026} onClose={() => {}} />)
    const user = userEvent.setup({ applyAccept: false })
    await user.upload(screen.getByLabelText('Mapping file (XLSX or CSV)'), new File(['x'], 'mapping.csv'))
    await user.click(await screen.findByRole('button', { name: 'Import courses and permissions' }))
    expect(screen.getByText(/2 course\(s\) not in the file will be deleted/)).toBeInTheDocument()
    expect(applyMutate).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Yes, apply import' }))
    await waitFor(() => expect(applyMutate).toHaveBeenCalledTimes(1))
  })

  it('goes back from the confirm step without applying', async () => {
    renderApp(<ImportMappingModal curriculum={curriculum} year={2026} onClose={() => {}} />)
    const user = userEvent.setup({ applyAccept: false })
    await user.upload(screen.getByLabelText('Mapping file (XLSX or CSV)'), new File(['x'], 'mapping.csv'))
    await user.click(await screen.findByRole('button', { name: 'Import courses and permissions' }))
    await user.click(screen.getByRole('button', { name: 'Go back' }))
    expect(screen.queryByText(/will be deleted/)).not.toBeInTheDocument()
  })
})
