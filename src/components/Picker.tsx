import { useState } from 'react'
import { useDebounced } from '../lib/hooks'
import { useApi } from '../lib/query'
import type { Option, Page } from '../lib/types'

type Props = {
  id: string
  source: string
  option: (row: never) => Option
  onChange: (value: string) => void
  invalid: boolean
}

/** Search-as-you-type choice. The server does the searching, so it works with any number of rows. */
export function Picker({ id, source, option, onChange, invalid }: Props) {
  const [text, setText] = useState('')
  const [chosen, setChosen] = useState<Option | null>(null)
  const search = useDebounced(text)
  const { data, isPending, error } = useApi<Page<never>>(
    chosen ? null : `${source}${source.includes('?') ? '&' : '?'}page_size=8&search=${encodeURIComponent(search)}`,
  )
  if (chosen) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-line bg-lilac px-3 py-2">
        {chosen.label}
        <button type="button" className="link" onClick={() => { setChosen(null); onChange('') }}>
          Change
        </button>
      </div>
    )
  }
  return (
    <div>
      <input id={id} type="search" className="input" placeholder="Type to search" autoComplete="off" aria-invalid={invalid} value={text} onChange={(e) => setText(e.target.value)} />
      <ul className="mt-1 max-h-44 overflow-y-auto rounded-xl border border-line">
        {error ? (
          <li className="px-3 py-2 text-bad">Could not load the list.</li>
        ) : isPending || !data ? (
          <li className="px-3 py-2 text-ink-2">Loading…</li>
        ) : data.results.length === 0 ? (
          <li className="px-3 py-2 text-ink-2">Nothing found.</li>
        ) : (
          data.results.map((row) => {
            const o = option(row)
            return (
              <li key={o.value}>
                <button type="button" className="w-full px-3 py-2 text-left hover:bg-lilac" onClick={() => { setChosen(o); onChange(o.value) }}>
                  {o.label}
                </button>
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}
