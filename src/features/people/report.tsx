import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { IconName } from '../../components/icons'
import { Failed, Tile } from '../../components/ui'
import type { Query } from '../../lib/query'

/** The pieces that the pages about one student and one trainer share. */
export function Tabs({ name, tabs, now }: { name: string; tabs: { key: string; label: string }[]; now: string }) {
  return (
    <nav aria-label={name} className="pills mb-5 w-fit">
      {tabs.map((t) => (
        <Link key={t.key} to={t.key ? `?tab=${t.key}` : '?'} aria-current={t.key === now ? 'page' : undefined} className="pill">
          {t.label}
        </Link>
      ))}
    </nav>
  )
}

/** The numbers at the top, once they are here. */
export function Stats<T>({ query, children }: { query: Query<T>; children: (data: T) => ReactNode }) {
  const { data, error, refetch } = query
  if (data === undefined && error) return <div className="mb-6"><Failed error={error} retry={refetch} /></div>
  const grid = 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'
  if (data === undefined) {
    return (
      <div role="status" aria-label="Loading" className={`mb-6 ${grid}`}>
        {[0, 1, 2].map((n) => <div key={n} className="card h-28" />)}
      </div>
    )
  }
  return <section aria-label="Summary" className={`mb-8 ${grid}`}>{children(data)}</section>
}

/** One number. Pressing it opens the tab it comes from. */
export function Stat({ to, icon, title, value, note, children }: { to: string; icon: IconName; title: string; value: ReactNode; note: string; children?: ReactNode }) {
  return (
    <Link to={`?tab=${to}`} className="card-link flex gap-4">
      <Tile icon={icon} />
      <span className="min-w-0">
        <span className="block text-xs text-ink-2">{title}</span>
        <span className="block font-display text-xl font-semibold tabular-nums">{value}</span>
        <span className="block">{note}</span>
        {children && <span className="block text-xs text-ink-2">{children}</span>}
      </span>
    </Link>
  )
}
