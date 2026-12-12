import { ArrowLeft } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { PageHeader } from '../../components/layout/PageHeader'
import { RoleBadge } from '../../components/ui/Badge'
import { useMe } from '../auth/api'
import { findGuide } from './access'

export function GuideDetailPage() {
  const { slug = '' } = useParams()
  const { data: me } = useMe()
  if (!me) return null

  const guide = findGuide(me.user.role, slug)
  // Unknown guide, or one written for a higher role: back to the list.
  if (!guide) return <Navigate to="/guide" replace />

  return (
    <div className="p-6 space-y-5 w-full max-w-5xl">
      <Link to="/guide" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-800">
        <ArrowLeft size={16} />
        How-to guides
      </Link>
      <PageHeader title={guide.title} subtitle={guide.summary} actions={<RoleBadge role={guide.audience} />} />

      <ol className="space-y-5">
        {guide.steps.map((step, index) => (
          <li key={index} className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 space-y-3">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="h-7 w-7 shrink-0 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-sm font-semibold flex items-center justify-center"
              >
                {index + 1}
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-gray-900">{step.title}</h2>
                {step.text && <p className="text-sm text-gray-600 mt-0.5">{step.text}</p>}
                {step.bullets && (
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-gray-600">
                    {step.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            {step.image && (
              <img
                src={step.image}
                alt={`${guide.title}, step ${index + 1}: ${step.title}`}
                width={1800}
                height={1125}
                loading="lazy"
                decoding="async"
                className="w-full h-auto rounded-lg border border-gray-200"
              />
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}
