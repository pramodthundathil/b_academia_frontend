import { Link } from 'react-router'
import type { IconName } from '../../components/icons'
import { Icon } from '../../components/icons'
import { usePanel, useShortcuts } from '../../components/nav'
import { PanelCards } from '../../components/Panels'
import { Badge, Empty, Loaded, PageHead, Panel, Tile, Who } from '../../components/ui'
import { date, money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import type { Dashboard, Enrollment } from '../../lib/types'
import { Waiting } from './Waiting'

const ICONS: Record<string, IconName> = { '/students': 'users', '/trainers': 'teacher', '/courses': 'book', '/enrollments': 'enrol' }

export default function DashboardPage() {
  const me = useMe()
  const query = useApi<Dashboard>('/dashboard/')
  return (
    <>
      <PageHead title={`Hello, ${me.user.full_name.split(' ')[0]}`} note={`Here is how ${me.academy.name} is doing.`} />
      <PanelCards />
      <Waiting />
      <Loaded query={query}>
        {(d) => (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
              {d.counts.map((c) => (
                <Stat key={c.label} to={c.link} icon={ICONS[c.link] ?? 'chart'} value={String(c.value)} label={c.label} />
              ))}
              {d.revenue_30_days !== undefined && <Stat to="/payments" icon="wallet" value={money(d.revenue_30_days)} label="Collected in 30 days" wide />}
            </div>
            <QuickActions />
            <div className="grid items-start gap-6 xl:grid-cols-2">
              {d.recent && <ShortList title="Latest enrolments" icon="enrol" all="/enrollments" rows={d.recent} empty="No students enrolled yet." />}
              {d.expiring && <ShortList title="Access ending within 30 days" icon="clock" all="/enrollments?ordering=expires" rows={d.expiring} empty="Nobody's access is about to end." expiry />}
            </div>
          </div>
        )}
      </Loaded>
    </>
  )
}

function Stat({ to, icon, value, label, wide }: { to: string; icon: IconName; value: string; label: string; wide?: boolean }) {
  return (
    <Link to={to} className={`card-link flex flex-col gap-4 ${wide ? 'max-lg:col-span-2' : ''}`}>
      <Tile icon={icon} />
      <span>
        <span className="block font-display text-2xl font-semibold break-words tabular-nums">{value}</span>
        <span className="text-ink-2">{label}</span>
      </span>
    </Link>
  )
}

/** The jobs people come here to do, one press away. */
function QuickActions() {
  const shortcuts = useShortcuts(usePanel())
  if (shortcuts.length === 0) return null
  return (
    <section aria-label="Quick actions" className="card grid grid-cols-2 gap-2 p-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
      {shortcuts.map((s) => (
        <Link key={s.to} to={s.to} className="group flex min-h-14 items-center gap-3 rounded-xl px-3 font-medium hover:bg-canvas">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand transition group-hover:bg-brand group-hover:text-on-brand">
            <Icon name={s.icon} />
          </span>
          {s.label}
        </Link>
      ))}
    </section>
  )
}

function ShortList({ title, icon, all, rows, empty, expiry }: { title: string; icon: IconName; all: string; rows: Enrollment[]; empty: string; expiry?: boolean }) {
  return (
    <Panel title={title} icon={icon} action={rows.length > 0 && <Link to={all} className="link">See all</Link>}>
      {rows.length === 0 && <Empty>{empty}</Empty>}
      <ul className="divide-y divide-line">
        {rows.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <Who name={e.student} to={`/enrollments/${e.id}`} note={e.course} />
            <span className="shrink-0">{expiry ? date(e.access_expires_at) : <Badge value={e.status} />}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
