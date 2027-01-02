import type { ReactNode } from 'react'
import { Fragment, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ApiError } from '../lib/api'
import { useDebounced } from '../lib/hooks'
import { prefetch, useList } from '../lib/query'
import type { Choice } from '../lib/choices'
import type { Option, Page } from '../lib/types'
import { Choose } from './Choose'
import { Icon } from './icons'
import type { Kpi } from './Kpis'
import { Kpis } from './Kpis'
import { Empty, Failed, RowsLoading } from './ui'

export type Column<T> = { head: string; cell: (row: T) => ReactNode; sort?: string; right?: boolean }

type Picked = {
  name: string
  label: string
  source: string
  /** `also` sets other filters at the same time. */
  option: (row: never) => Choice
  /** Filters that make no sense once this one changes. */
  clears?: string[]
}

type Props<T> = {
  url: string
  /** Filters that the person cannot change. */
  fixed?: Record<string, string>
  columns?: Column<T>[]
  search?: string
  filters?: { name: string; label: string; options: Option[]; /** A menu even for a few choices, beside another row of buttons. */ isMenu?: boolean }[]
  /** Filters with too many choices for a menu: the server searches them. */
  pickers?: Picked[]
  /** Numbers above the list. Pressing one shows only those rows. */
  kpis?: Kpi[]
  /** Puts a heading above each run of rows that belong together. The server must keep them together. */
  groupBy?: (row: T) => { key: string; title: ReactNode }
  empty: ReactNode
  /** Show cards instead of a table. */
  card?: (row: T) => ReactNode
  /** Show full-width rows, one under another, instead of a table. */
  line?: (row: T) => ReactNode
  /** Extra classes for a table row, to make some rows stand out. */
  rowClass?: (row: T) => string
  /** A button beside the search. */
  action?: ReactNode
  /** Filters that are changed by something else on the page. */
  also?: string[]
  /** Keeps the filters behind one button. */
  fold?: boolean
  /** Lets people tick rows of a table. `bar` shows what can be done with those ticked. */
  pick?: { name: (row: T) => string; bar: (rows: T[], done: () => void) => ReactNode }
}

const PAGE_SIZE = 20
const MOST_PILLS = 5

/** Every list in the app. Paging, search, filters and sorting all happen on the server. */
export function DataList<T extends { id: string }>({ url, fixed, columns = [], search, filters = [], pickers = [], kpis, groupBy, empty, card, line, rowClass, action, also = [], fold, pick }: Props<T>) {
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
  const choices = [...pickers, ...filters].map((f) => f.name)
  const names = [...choices, ...also]
  if (kpis && !names.includes('show')) names.push('show')
  for (const key of ['search', 'ordering', ...names]) {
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

  const inUse = choices.filter((name) => params.get(name)).length
  const [unfolded, setUnfolded] = useState(inUse > 0)
  const shown = !fold || unfolded

  const [ticked, setTicked] = useState<string[]>([])
  const rows = data?.results ?? []
  const picked = pick && !isOld ? rows.filter((r) => ticked.includes(r.id)) : []

  const filtered = !!params.get('search') || names.some((name) => params.get(name))
  return (
    <section>
      {kpis && <Kpis url={url} query={query} items={kpis} now={params.get('show') ?? ''} onPick={(show) => set({ show })} />}
      {(search || filters.length > 0 || pickers.length > 0 || action) && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          {search && <SearchBox key={url} label={search} value={params.get('search') ?? ''} onChange={(v) => set({ search: v }, true)} />}
          {fold && choices.length > 0 && (
            <button type="button" aria-expanded={unfolded} className="btn-plain" onClick={() => setUnfolded(!unfolded)}>
              Filters{inUse > 0 && ` (${inUse})`}
              <Icon name="down" className={`size-4 transition ${unfolded ? 'rotate-180' : ''}`} />
            </button>
          )}
          {shown && pickers.map((p) => (
            <Choose
              key={p.name}
              label={p.label}
              // Subjects of the chosen course only, and so on.
              source={p.name !== 'course' && params.get('course') ? `${p.source}?course=${params.get('course')}` : p.source}
              all={p.source}
              option={p.option}
              value={params.get(p.name) ?? ''}
              onChange={(o) => set({ ...Object.fromEntries((p.clears ?? []).map((name) => [name, ''])), ...o?.also, [p.name]: o?.value ?? '' })}
            />
          ))}
          {shown && filters.map((f) => {
            const now = params.get(f.name) ?? ''
            // A few choices are quicker to press than to look for. With numbers above, those are pressed instead.
            return f.options.length <= MOST_PILLS && !kpis && !f.isMenu ? (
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
          {filtered && names.length > 1 && (
            <button type="button" className="link" onClick={() => set(Object.fromEntries(['search', ...names].map((name) => [name, ''])))}>
              Clear filters
            </button>
          )}
          {action && <div className="sm:ml-auto">{action}</div>}
        </div>
      )}
      {picked.length > 0 && (
        <div role="group" aria-label="Chosen" className="unfold mb-4 flex flex-wrap items-center gap-2 rounded-card border border-violet/40 bg-lilac/50 px-4 py-2.5">
          <span className="mr-2 font-medium">{picked.length} chosen</span>
          {pick!.bar(picked, () => setTicked([]))}
          <button type="button" className="link ml-auto" onClick={() => setTicked([])}>
            Clear
          </button>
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
            <ul className={`mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 transition-opacity ${isOld ? 'opacity-60' : ''}`}>
              {data.results.map((row) => (
                <li key={row.id} className="flex *:flex-1">
                  {card(row)}
                </li>
              ))}
            </ul>
          ) : line ? (
            <ul className={`divide-y divide-line transition-opacity ${isOld ? 'opacity-60' : ''}`}>
              {data.results.map((row) => (
                <li key={row.id}>{line(row)}</li>
              ))}
            </ul>
          ) : (
            <div className="overflow-x-auto">
              <table className={`list w-full transition-opacity ${isOld ? 'opacity-60' : ''}`}>
                <thead>
                  <tr className="border-b border-line bg-canvas/70 text-left text-xs text-ink-2">
                    {columns.map((c, n) => (
                      <th key={c.head} className={`px-5 py-3 font-medium ${c.right ? 'text-right' : ''}`}>
                        {pick && n === 0 && <input type="checkbox" aria-label="Choose all on this page" className="mr-4 size-4 align-middle accent-violet" checked={picked.length === rows.length} onChange={(e) => setTicked(e.target.checked ? rows.map((r) => r.id) : [])} />}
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
                  {data.results.map((row, n) => {
                    const group = groupBy?.(row)
                    const isFirst = group && (n === 0 || groupBy!(data.results[n - 1]).key !== group.key)
                    return (
                      <Fragment key={row.id}>
                        {isFirst && (
                          <tr className="bg-lilac/50">
                            <th scope="rowgroup" colSpan={columns.length} className="px-5 py-2.5 text-left font-semibold">
                              {group.title}
                            </th>
                          </tr>
                        )}
                        <tr className={`transition hover:bg-canvas/60 ${rowClass?.(row) ?? ''}`}>
                          {columns.map((c, n) => (
                            <td key={c.head} data-label={c.head} className={`px-5 py-3.5 ${c.right ? 'sm:text-right' : ''}`}>
                              {pick && n === 0 ? (
                                <div className="flex min-w-0 items-center gap-4">
                                  <input
                                    type="checkbox"
                                    aria-label={`Choose ${pick.name(row)}`}
                                    className="size-4 shrink-0 accent-violet"
                                    checked={ticked.includes(row.id)}
                                    onChange={(e) => setTicked((old) => (e.target.checked ? [...old, row.id] : old.filter((id) => id !== row.id)))}
                                  />
                                  <div className="min-w-0 break-words">{c.cell(row)}</div>
                                </div>
                              ) : (
                                <div className="min-w-0 break-words">{c.cell(row)}</div>
                              )}
                            </td>
                          ))}
                        </tr>
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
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
  const [seen, setSeen] = useState(value)
  // Changed from outside, by "Clear filters" or the back button: show that.
  if (value !== seen) {
    setSeen(value)
    if (value !== settled) setText(value)
  }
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
