import { Link } from 'react-router'
import { Tile } from '../../components/ui'
import { usePolled } from '../../lib/query'
import type { Page } from '../../lib/types'
import type { Pending } from './pending'
import { usePending } from './pending'

/** How much is waiting. Pressing a number opens the list. */
export function Waiting() {
  const items = usePending()
  if (items.length === 0) return null
  return (
    <section aria-label="Waiting for you" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]">
      {items.map((p) => (
        <Count key={p.kind} item={p} />
      ))}
    </section>
  )
}

function Count({ item: p }: { item: Pending }) {
  // One row is enough: the page says how many there are.
  const { data } = usePolled<Page<unknown>>(`${p.url}?${new URLSearchParams({ ...p.fixed, page_size: '1' })}`, 60)
  return (
    <Link to={`/pending/${p.kind}`} className="card-link flex items-center gap-4">
      <Tile icon={p.icon} className={`size-11 max-sm:hidden ${data?.count ? 'bg-warn-bg text-warn' : 'bg-lilac text-link'}`} />
      <span className="min-w-0">
        <span className="block font-display text-2xl font-semibold tabular-nums">{data?.count ?? '–'}</span>
        <span className="text-ink-2">{p.label}</span>
      </span>
    </Link>
  )
}
