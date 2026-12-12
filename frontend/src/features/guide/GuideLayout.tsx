import { Outlet, useLocation, useNavigate } from 'react-router'
import { PageHeader } from '../../components/layout/PageHeader'
import { Tabs } from '../../components/ui/Tabs'

const TABS = [
  { id: 'guides', label: 'How-to guides' },
  { id: 'troubleshooting', label: 'Troubleshooting' },
  { id: 'reference', label: 'Reference' },
] as const

type TabId = (typeof TABS)[number]['id']

const PATHS: Record<TabId, string> = {
  guides: '/guide',
  troubleshooting: '/guide/troubleshooting',
  reference: '/guide/reference',
}

/** Header and the two sections (tabs); the guide itself opens on its own page. */
export function GuideLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const path = pathname.replace(/\/$/, '')
  const active: TabId = TABS.find((t) => PATHS[t.id] === path)?.id ?? 'guides'

  return (
    <div className="p-6 space-y-5 w-full">
      <PageHeader title="User Guide" subtitle="Step-by-step help for your role." />
      <Tabs tabs={TABS} active={active} label="User Guide sections" onChange={(id) => void navigate(PATHS[id])} />
      <Outlet />
    </div>
  )
}
