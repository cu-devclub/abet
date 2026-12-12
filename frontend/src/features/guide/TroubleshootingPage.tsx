import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { EmptyState } from '../../components/ui/EmptyState'
import { SearchInput } from '../../components/ui/SearchInput'
import { useMe } from '../auth/api'
import { issueCategoriesFor } from './access'

export function TroubleshootingPage() {
  const { data: me } = useMe()
  const [query, setQuery] = useState('')
  if (!me) return null

  const categories = issueCategoriesFor(me.user.role, query)

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-3 flex">
        <SearchInput value={query} onChange={setQuery} placeholder="Search problems, messages or error codes..." />
      </div>
      {categories.length === 0 && <EmptyState>No matching problems</EmptyState>}
      {categories.map((category) => (
        <section key={category.id} aria-labelledby={`issue-category-${category.id}`} className="space-y-2">
          <h2 id={`issue-category-${category.id}`} className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            {category.title}
          </h2>
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm divide-y divide-gray-100 overflow-hidden">
            {category.issues.map((issue) => (
              <details key={issue.id} className="group">
                <summary className="flex items-center gap-3 px-5 py-3.5 cursor-pointer select-none hover:bg-gray-50 list-none [&::-webkit-details-marker]:hidden">
                  <span className="flex-1 text-sm font-medium text-gray-900">{issue.title}</span>
                  <ChevronDown size={16} className="text-gray-400 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-5 pb-5 space-y-3 text-sm text-gray-600">
                  <p>
                    <span className="font-semibold text-gray-900">What it means: </span>
                    {issue.cause}
                  </p>
                  <div>
                    <p className="font-semibold text-gray-900">What to do</p>
                    <ul className="mt-1 list-disc pl-5 space-y-1">
                      {issue.fix.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                  {issue.image && (
                    <img
                      src={issue.image}
                      alt={`Screenshot: ${issue.title}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full max-w-xl h-auto rounded-lg border border-gray-200"
                    />
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
