import { useState } from 'react'
import { Link } from 'react-router'
import { type Choice, FEW, withQuery } from '../lib/choices'
import { useDebounced } from '../lib/hooks'
import { useList } from '../lib/query'
import type { Page } from '../lib/types'
import { Icon } from './icons'

const ROW = 'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-canvas'

/** The few rows that match what is typed. The server searches, so it is as quick with a million rows. */
export function useChoices(source: string | null, option: (row: never) => Choice) {
  const [text, setText] = useState('')
  const [page, setPage] = useState(1)
  const search = useDebounced(text.trim(), 150)
  const query = new URLSearchParams({ page_size: String(FEW), ...(search && { search }), ...(page > 1 && { page: String(page) }) })
  const { data, error, isOld } = useList<Page<never>>(source && withQuery(source, String(query)))
  return {
    text,
    type: (value: string) => {
      setText(value)
      setPage(1)
    },
    page,
    setPage,
    rows: data?.results.map((row) => ({ row, choice: option(row) })),
    count: data?.count ?? 0,
    error,
    /** The rows on screen are still those of the letters before. */
    isOld: isOld || search !== text.trim(),
  }
}
export type Choices = ReturnType<typeof useChoices>

type Props = {
  choices: Choices
  value: string
  /** A first row for choosing nothing. */
  none?: string
  onPick: (choice: Choice | null, row?: never) => void
  /** For a box that keeps the keyboard: the id of the list, and the row the arrow keys are on. */
  id?: string
  active?: number
}

export function ChoiceList({ choices, value, none, onPick, id, active }: Props) {
  const { rows, error, page, setPage, count, isOld, text } = choices
  const role = id ? 'option' : undefined
  const tick = <Icon name="check" className="size-4 shrink-0 text-ok" />
  return (
    <>
      <ul id={id} role={id ? 'listbox' : undefined} aria-busy={isOld} className={isOld && rows ? 'opacity-60' : ''}>
        {none && !text.trim() && page === 1 && (
          <li role={id && 'presentation'}>
            <button type="button" role={role} tabIndex={id ? -1 : undefined} aria-selected={id ? !value : undefined} className={ROW} onClick={() => onPick(null)}>
              {none} {!value && tick}
            </button>
          </li>
        )}
        {rows?.map(({ row, choice: c }, n) => {
          const inside = (
            <>
              <span className="min-w-0 break-words">
                {c.label}
                {c.note && <span className="block text-xs text-ink-2">{c.note}</span>}
              </span>
              {c.value === value && tick}
            </>
          )
          return (
            <li key={c.value} role={id && 'presentation'}>
              {c.to ? (
                <Link to={c.to} aria-current={c.value === value ? 'true' : undefined} className={ROW}>
                  {inside}
                </Link>
              ) : (
                <button
                  type="button"
                  id={id && `${id}-${n}`}
                  role={role}
                  tabIndex={id ? -1 : undefined}
                  aria-selected={id ? c.value === value : undefined}
                  aria-current={!id && c.value === value ? 'true' : undefined}
                  className={`${ROW} ${n === active ? 'bg-lilac' : ''}`}
                  onClick={() => onPick(c, row)}
                >
                  {inside}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {error ? (
        <p className="px-3 py-2 text-bad">Could not load the list.</p>
      ) : !rows ? (
        <p className="px-3 py-2 text-ink-2">Loading…</p>
      ) : (
        rows.length === 0 && <p className="px-3 py-2 text-ink-2">Nothing found.</p>
      )}
      {count > FEW && (
        <div className="mt-1 flex items-center justify-between border-t border-line pt-1 text-xs text-ink-2">
          <button type="button" aria-label="Previous choices" className="btn-icon disabled:opacity-40" disabled={page === 1 || isOld} onClick={() => setPage(page - 1)}>
            <Icon name="back" className="size-4" />
          </button>
          Page {page} of {Math.ceil(count / FEW)}
          <button type="button" aria-label="More choices" className="btn-icon disabled:opacity-40" disabled={page * FEW >= count || isOld} onClick={() => setPage(page + 1)}>
            <Icon name="next" className="size-4" />
          </button>
        </div>
      )}
    </>
  )
}
