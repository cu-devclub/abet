import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { PageHeader } from '../../components/layout/PageHeader'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Count, FilterToolbar } from '../../components/ui/FilterToolbar'
import { PageSpinner } from '../../components/ui/Spinner'
import { useToast } from '../../components/ui/useToast'
import { plural } from '../../lib/format'
import { sortRows, useSort } from '../../lib/useSort'
import type { Curriculum } from '../curricula/types'
import { useOrgFilters } from '../shared/useOrgFilters'
import { useOrgOptions } from '../shared/useOrgOptions'
import { useDownloadCover, useRemoveCovers } from './api'
import { CoverPreviewModal } from './components/CoverPreviewModal'
import { CoverTable, type CoverSortField } from './components/CoverTable'
import { UploadCoverModal } from './components/UploadCoverModal'

type Dialog =
  | { kind: 'upload'; curriculum: Curriculum | null }
  | { kind: 'preview'; curriculum: Curriculum }
  | { kind: 'remove'; curriculum: Curriculum }
  | { kind: 'bulk-remove' }
  | null

function sortValue(curr: Curriculum, field: CoverSortField): string {
  switch (field) {
    case 'name':
      return curr.name
    case 'department':
      return curr.department.name
    case 'cover':
      return curr.cover?.filename ?? ''
    case 'time':
      return curr.cover?.updated_at ?? ''
  }
}

export function CoversPage() {
  const toast = useToast()
  const org = useOrgOptions()
  const filters = useOrgFilters()
  const sort = useSort<CoverSortField>('department')
  const [selected, setSelected] = useState<string[]>([])
  const [dialog, setDialog] = useState<Dialog>(null)
  const remove = useRemoveCovers()
  const download = useDownloadCover()
  const { curricula } = org

  const query = filters.search.trim().toLowerCase()
  const rows = useMemo(() => {
    const filtered = curricula.filter((curr) => {
      if (!query) return true
      return [curr.name, curr.code, curr.department.name, curr.cover?.filename].some((v) => v?.toLowerCase().includes(query))
    })
    return sortRows(filtered, (c) => sortValue(c, sort.field), sort.direction)
  }, [curricula, query, sort.field, sort.direction])

  const selectedWithCovers = curricula.filter((c) => selected.includes(c.id) && c.cover)

  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  const toggleAll = () => setSelected(selected.length === rows.length ? [] : rows.map((c) => c.id))

  const doRemove = (ids: string[], message: string) => {
    setDialog(null)
    remove.mutate(ids, {
      onSuccess: () => {
        setSelected((prev) => prev.filter((id) => !ids.includes(id)))
        toast.info(message)
      },
    })
  }

  const closeDialog = () => setDialog(null)

  return (
    <div className="p-6 space-y-5 w-full">
      <div className="space-y-4">
        <PageHeader
          title="Cover Page"
          subtitle="Manage standard course cover PDFs by curriculum. All courses under the same curriculum share the same cover."
          actions={
            <>
              {selectedWithCovers.length > 0 && (
                <Button variant="danger" icon={Trash2} onClick={() => setDialog({ kind: 'bulk-remove' })}>
                  Remove Covers ({selectedWithCovers.length})
                </Button>
              )}
            </>
          }
        />
      </div>

      <FilterToolbar
        search={filters.search}
        onSearch={filters.setSearch}
        placeholder="Search curriculum, department, cover..."
        summary={
          <>
            Showing <Count>{rows.length}</Count> {plural(rows.length, 'curriculum', 'curriculums')}
          </>
        }
        filters={[]}
        onClearAll={filters.clearAll}
      />

      {org.isLoading ? (
        <PageSpinner />
      ) : (
        <CoverTable
          curricula={rows}
          sort={sort}
          selected={selected}
          onToggle={toggle}
          onToggleAll={toggleAll}
          onPreview={(curriculum) => setDialog({ kind: 'preview', curriculum })}
          onDownload={(curriculum) => download.mutate(curriculum)}
          onUpload={(curriculum) => setDialog({ kind: 'upload', curriculum })}
          onRemove={(curriculum) => setDialog({ kind: 'remove', curriculum })}
        />
      )}

      {dialog?.kind === 'upload' && <UploadCoverModal curricula={curricula} fixed={dialog.curriculum} onClose={closeDialog} />}
      {dialog?.kind === 'preview' && <CoverPreviewModal curriculum={dialog.curriculum} onClose={closeDialog} />}
      <ConfirmDialog
        isOpen={dialog?.kind === 'remove'}
        title="Remove Cover PDF"
        confirmLabel="Remove Cover"
        loading={remove.isPending}
        onClose={closeDialog}
        onConfirm={() => {
          if (dialog?.kind === 'remove') {
            doRemove([dialog.curriculum.id], `Cover removed from ${dialog.curriculum.name}.`)
          }
        }}
      >
        <p className="text-sm text-gray-600">
          Are you sure you want to remove the cover PDF from curriculum <strong>"{dialog?.kind === 'remove' ? dialog.curriculum.name : ''}"</strong>? Courses
          under this curriculum will no longer have a cover sheet attached until a new one is uploaded.
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        isOpen={dialog?.kind === 'bulk-remove'}
        title="Remove Selected Covers"
        confirmLabel={`Remove Covers (${selectedWithCovers.length})`}
        loading={remove.isPending}
        onClose={closeDialog}
        onConfirm={() => doRemove(selectedWithCovers.map((c) => c.id), 'Covers removed from selected curriculums.')}
      >
        <p className="text-sm text-gray-600">
          Are you sure you want to remove cover PDFs from the <strong>{selectedWithCovers.length}</strong> selected curriculum(s)? This action cannot be undone.
        </p>
      </ConfirmDialog>
    </div>
  )
}
