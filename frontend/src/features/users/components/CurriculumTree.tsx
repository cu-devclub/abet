import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { TextInput } from '../../../components/ui/Field'
import type { Curriculum } from '../../curricula/types'
import type { Department } from '../../departments/types'

interface CurriculumTreeProps {
  /** Departments to list (already limited to what the viewer may grant). */
  departments: Department[]
  /** Curricula to list (already limited to what the viewer may grant). */
  curricula: Curriculum[]
  /** Selected curriculum ids: the only thing the caller saves. */
  value: string[]
  onChange: (ids: string[]) => void
  /** Accessible name of the whole picker. */
  label: string
}

const byCode = <T extends { code: string }>(a: T, b: T) => a.code.localeCompare(b.code)

/**
 * Shared picker for the Admin scope (#01) and the Staff curriculum access (#02): tick a department to reveal its
 * curricula (all ticked), then untick the ones that do not apply. A ticked department is UI state only: it is not
 * derived from the curricula, never partially ticked, and never sent to the API.
 */
export function CurriculumTree({ departments, curricula, value, onChange, label }: CurriculumTreeProps) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Set<string>>(() => {
    const ids = new Set(value)
    return new Set(curricula.filter((c) => ids.has(c.id)).map((c) => c.department.id))
  })

  const tree = useMemo(() => {
    const byDept = new Map<string, Curriculum[]>()
    for (const c of curricula) byDept.set(c.department.id, [...(byDept.get(c.department.id) ?? []), c])
    return [...departments].sort(byCode).map((d) => ({ dept: d, curricula: (byDept.get(d.id) ?? []).sort(byCode) }))
  }, [departments, curricula])

  const selected = new Set(value)
  const q = query.trim().toLowerCase()
  const matches = (o: { code: string; name: string }) => `${o.code} ${o.name}`.toLowerCase().includes(q)

  const toggleDept = (deptId: string, deptCurricula: Curriculum[]) => {
    const ids = new Set(deptCurricula.map((c) => c.id))
    if (open.has(deptId)) {
      setOpen((prev) => new Set([...prev].filter((id) => id !== deptId)))
      onChange(value.filter((id) => !ids.has(id)))
    } else {
      setOpen((prev) => new Set(prev).add(deptId))
      onChange([...value.filter((id) => !ids.has(id)), ...deptCurricula.map((c) => c.id)])
    }
  }
  const toggleCurriculum = (id: string) => onChange(selected.has(id) ? value.filter((x) => x !== id) : [...value, id])

  const rows = tree.filter(({ dept, curricula: list }) => !q || matches(dept) || list.some(matches))
  const chips = tree.flatMap(({ curricula: list }) => list.filter((c) => selected.has(c.id)))

  return (
    <div role="group" aria-label={label} className="space-y-2">
      <TextInput
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter departments or curricula..."
        aria-label={`${label}: filter`}
      />
      <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
        {rows.map(({ dept, curricula: all }) => {
          const isOpen = open.has(dept.id)
          const picked = all.filter((c) => selected.has(c.id)).length
          const deptHit = !q || matches(dept)
          const shown = all.filter((c) => deptHit || matches(c))
          return (
            <div key={dept.id} className="p-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  aria-label={`Department ${dept.code}`}
                  checked={isOpen}
                  disabled={all.length === 0}
                  onChange={() => toggleDept(dept.id, all)}
                  className="h-3.5 w-3.5 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 cursor-pointer disabled:cursor-not-allowed"
                />
                <span className="text-xs font-semibold text-gray-800">{dept.code}</span>
                <span className="text-xs text-gray-500 truncate">— {dept.name}</span>
                {all.length === 0 && <span className="text-[11px] text-gray-400 italic">No curricula yet</span>}
                {isOpen && (
                  <span className="ml-auto text-[11px] rounded-full bg-gray-100 text-gray-600 px-1.5">
                    {picked} / {all.length}
                  </span>
                )}
              </div>
              {isOpen && (
                <div className="mt-1.5 ml-6 space-y-1">
                  {shown.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        aria-label={`Curriculum ${c.code}`}
                        checked={selected.has(c.id)}
                        onChange={() => toggleCurriculum(c.id)}
                        className="h-3.5 w-3.5 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 cursor-pointer"
                      />
                      {c.code} — {c.name}
                    </label>
                  ))}
                  {picked === 0 && (
                    <p className="text-[11px] text-amber-600">No curricula selected — this department will not be saved.</p>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {rows.length === 0 && (
          <p className="p-3 text-xs text-gray-400 italic">{tree.length === 0 ? 'Nothing to select.' : 'No match.'}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5" aria-label={`${label}: selected curricula`}>
        {chips.map((c) => (
          <span
            key={c.id}
            title={c.name}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] bg-indigo-100 text-indigo-700"
          >
            {c.code}
            <button
              type="button"
              aria-label={`Remove ${c.code}`}
              onClick={() => toggleCurriculum(c.id)}
              className="cursor-pointer hover:text-indigo-900"
            >
              <X size={10} />
            </button>
          </span>
        ))}
        {chips.length === 0 && <span className="text-[11px] text-gray-400 italic">No curricula selected.</span>}
      </div>
    </div>
  )
}
