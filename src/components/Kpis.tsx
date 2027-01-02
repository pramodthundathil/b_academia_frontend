import { useList } from '../lib/query'
import type { IconName } from './icons'
import { Tile } from './ui'

/** `show` is what the list is asked for when it is pressed. Empty is everything. */
export type Kpi = { show: string; label: string; icon: IconName; tone?: 'ok' | 'warn' | 'bad' }

const TONES = { ok: 'bg-ok-bg text-ok', warn: 'bg-warn-bg text-warn', bad: 'bg-bad-bg text-bad', none: 'bg-lilac text-link' }

/** The numbers above a list. The server counts them, with the same search and filters as the list. */
export function Kpis({ url, query, items, now, onPick }: { url: string; query: URLSearchParams; items: Kpi[]; now: string; onPick: (show: string) => void }) {
  const same = new URLSearchParams(query)
  for (const key of ['show', 'ordering', 'group']) same.delete(key)
  const { data, isOld } = useList<Record<string, number>>(`${url}summary/${same.size ? `?${same}` : ''}`)
  return (
    <div role="group" aria-label="Summary" className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
      {items.map((k) => {
        const on = now === k.show
        return (
          <button key={k.show} type="button" aria-pressed={on} className={`card-link flex items-center gap-3 p-4 text-left ${on ? 'border-violet ring-1 ring-violet' : ''}`} onClick={() => onPick(on ? '' : k.show)}>
            <Tile icon={k.icon} className={`size-10 max-sm:hidden ${TONES[k.tone ?? 'none']}`} />
            <span className="min-w-0">
              <span className={`block font-display text-xl font-semibold tabular-nums ${isOld ? 'opacity-60' : ''}`}>{data ? data[k.show || 'total'] : '–'}</span>
              <span className="block text-xs text-ink-2">{k.label}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
