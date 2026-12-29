import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ApiError } from '../lib/api'
import { useDebounced } from '../lib/hooks'
import { prefetch, useList } from '../lib/query'
import type { Option, Page } from '../lib/types'
import { Icon } from './icons'
import { Empty, Failed, RowsLoading } from './ui'

export type Column<T> = { head: string; cell: (row: T) => ReactNode; sort?: string; right?: boolean }

type Props<T> = {
  url: string
  /** Filters that the person cannot change. */
  fixed?: Record<string, string>
  columns?: Column<T>[]
  search?: string
  filters?: { name: string; label: string; options: Option[] }[]
  empty: ReactNode
  /** Show cards instead of a table. */
  card?: (row: T) => ReactNode
  /** Extra classes for a table row, to make some rows stand out. */
  rowClass?: (row: T) => string
  /** A button beside the search. */
  action?: ReactNode
}

const PAGE_SIZE = 20
const MOST_PILLS = 5

/** Every list in the app. Paging, search, filters and sorting all happen on the server. */
export function DataList<T extends { id: string }>({ url, fixed, columns = [], search, filters = [], empty, card, rowClass, action }: Props<T>) {
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const ordering = params.get('ordering') ?? ''

  const set = (changes: Record<string, string>, replace = false) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old)
        if (!('page' in changes)) next.delete('page')
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace },
    )

  const query = new URLSearchParams(fixed)
  for (const key of ['search', 'ordering', ...filters.map((f) => f.name)]) {
    const value = params.get(key)
    if (value) query.set(key, value)
  }
  const pathFor = (n: number) => {
    const q = new URLSearchParams(query)
    if (n > 1) q.set('page', String(n))
    return q.size ? `${url}?${q}` : url
  }
  const { data, error, isOld, refetch } = useList<Page<T>>(pathFor(page))

  // Fetch the next page early, so turning the page is instant.
  const hasNext = !!data?.next && !isOld
  const nextPath = pathFor(page + 1)
  useEffect(() => {
    if (hasNext) prefetch(nextPath)
  }, [hasNext, nextPath])

  // The last row of a page was removed: go back to the first page.
  const gone = page > 1 && error instanceof ApiError && error.status === 404
  useEffect(() => {
    if (gone) set({ page: '' }, true)
  })

  const filtered = !!params.get('search') || filters.some((f) => params.get(f.name))
  return (
    <section>
      {(search || filters.length > 0 || action) && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          {search && <SearchBox key={url} label={search} value={params.get('search') ?? ''} onChange={(v) => set({ search: v }, true)} />}
          {filters.map((f) => {
            const now = params.get(f.name) ?? ''
            // A few choices are quicker to press than to look for.
            return f.options.length <= MOST_PILLS ? (
              <div key={f.name} role="group" aria-label={f.label} className="pills">
                {[{ value: '', label: 'All' }, ...f.options].map((o) => (
                  <button key={o.value} type="button" aria-current={now === o.value ? 'true' : undefined} className="pill" onClick={() => set({ [f.name]: o.value })}>
                    {o.label}
                  </button>
                ))}
              </div>
            ) : (
              <select key={f.name} aria-label={f.label} className="input w-auto" value={now} onChange={(e) => set({ [f.name]: e.target.value })}>
                <option value="">{f.label}: all</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )
          })}
          {action && <div className="sm:ml-auto">{action}</div>}
        </div>
      )}
      {error && !gone ? (
        <Failed error={error} retry={refetch} />
      ) : !data ? (
        <RowsLoading cards={!!card} />
      ) : (
        <div className={card && data.count > 0 ? '' : 'card overflow-hidden p-0'}>
          {data.count === 0 ? (
            <Empty>{filtered ? 'Nothing matches your search.' : empty}</Empty>
          ) : card ? (
            <ul className={`mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${isOld ? 'opacity-60' : ''}`}>
              {data.results.map((row) => (
                <li key={row.id} className="flex *:flex-1">
                  {card(row)}
                </li>
              ))}
            </ul>
          ) : (
            <table className={`list w-full ${isOld ? 'opacity-60' : ''}`}>
              <thead>
                <tr className="border-b border-line bg-canvas/70 text-left text-xs text-ink-2">
                  {columns.map((c) => (
                    <th key={c.head} className={`px-5 py-3 font-medium ${c.right ? 'text-right' : ''}`}>
                      {c.sort ? (
                        <button type="button" className="hover:text-link" onClick={() => set({ ordering: ordering === c.sort ? `-${c.sort}` : c.sort! })}>
                          {c.head} {ordering === c.sort ? '↑' : ordering === `-${c.sort}` ? '↓' : '↕'}
                        </button>
                      ) : (
                        c.head
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.results.map((row) => (
                  <tr key={row.id} className={`transition hover:bg-canvas/60 ${rowClass?.(row) ?? ''}`}>
                    {columns.map((c) => (
                      <td key={c.head} data-label={c.head} className={`px-5 py-3.5 ${c.right ? 'sm:text-right' : ''}`}>
                        <div className="min-w-0 break-words">{c.cell(row)}</div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data.count > 0 && !(card && data.count <= PAGE_SIZE) && (
            <nav aria-label="Pages" className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-ink-2 ${card ? '' : 'border-t border-line'}`}>
              <span>
                {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, data.count)} of {data.count}
              </span>
              {data.count > PAGE_SIZE && (
                <span className="flex items-center gap-2">
                  <button type="button" aria-label="Previous page" className="btn-plain px-3" disabled={!data.previous} onClick={() => set({ page: page > 2 ? String(page - 1) : '' })}>
                    <Icon name="back" className="size-4" />
                  </button>
                  <span className="px-1 tabular-nums">
                    Page {page} of {Math.ceil(data.count / PAGE_SIZE)}
                  </span>
                  <button type="button" aria-label="Next page" className="btn-plain px-3" disabled={!data.next} onClick={() => set({ page: String(page + 1) })}>
                    <Icon name="next" className="size-4" />
                  </button>
                </span>
              )}
            </nav>
          )}
        </div>
      )}
    </section>
  )
}

function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value)
  const settled = useDebounced(text)
  useEffect(() => {
    if (settled !== value) onChange(settled)
    // Only when typing stops; not when the address changes for another reason.
    // oxlint-disable-next-line exhaustive-deps
  }, [settled])
  return (
    <label className="relative block w-full sm:w-80">
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-2" />
      <input type="search" aria-label={label} placeholder={label} className="input pl-10" value={text} onChange={(e) => setText(e.target.value)} />
    </label>
  )
}
