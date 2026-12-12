import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { RoleBadge } from '../../components/ui/Badge'
import { useMe } from '../auth/api'
import { guideGroupsFor } from './access'

export function GuideListPage() {
  const { data: me } = useMe()
  if (!me) return null

  return (
    <div className="space-y-6">
      {guideGroupsFor(me.user.role).map((group) => (
        <section key={group.id} aria-labelledby={`guide-group-${group.id}`} className="space-y-2">
          <h2 id={`guide-group-${group.id}`} className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            {group.title}
          </h2>
          <ul className="bg-white border border-gray-200 rounded-xl shadow-sm divide-y divide-gray-100 overflow-hidden">
            {group.guides.map((guide) => (
              <li key={guide.slug}>
                <Link
                  to={`/guide/${guide.slug}`}
                  className="flex items-center gap-3 px-5 py-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900">{guide.title}</p>
                    <p className="text-sm text-gray-500 mt-0.5">{guide.summary}</p>
                  </div>
                  <RoleBadge role={guide.audience} />
                  <ChevronRight size={16} className="text-gray-400 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
