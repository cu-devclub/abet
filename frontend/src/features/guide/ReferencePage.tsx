import { TableCard, Th } from '../../components/ui/Table'
import { useMe } from '../auth/api'
import { referenceFor } from './access'

export function ReferencePage() {
  const { data: me } = useMe()
  if (!me) return null

  return (
    <div className="space-y-6">
      {referenceFor(me.user.role).map((section) => (
        <section key={section.id} aria-labelledby={`reference-${section.id}`} className="space-y-2">
          <h2 id={`reference-${section.id}`} className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            {section.title}
          </h2>
          {section.table && (
            <TableCard>
              <thead className="bg-gray-50">
                <tr>
                  {section.table.columns.map((c) => (
                    <Th key={c}>{c}</Th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {section.table.rows.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, i) => (
                      <td
                        key={i}
                        className={
                          i === 0
                            ? 'px-5 py-3 text-sm font-medium text-gray-900 align-top'
                            : 'px-5 py-3 text-sm text-gray-600 align-top'
                        }
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </TableCard>
          )}
          {section.terms && (
            <dl className="bg-white border border-gray-200 rounded-xl shadow-sm divide-y divide-gray-100 overflow-hidden">
              {section.terms.map((t) => (
                <div key={t.term} className="px-5 py-3 sm:flex sm:gap-6">
                  <dt className="text-sm font-medium text-gray-900 sm:w-44 shrink-0">{t.term}</dt>
                  <dd className="text-sm text-gray-600 mt-0.5 sm:mt-0">{t.definition}</dd>
                </div>
              ))}
            </dl>
          )}
          {section.notes && (
            <ul className="list-disc pl-5 space-y-1 text-sm text-gray-600">
              {section.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  )
}
