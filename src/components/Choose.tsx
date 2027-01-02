import { type Choice, withQuery } from '../lib/choices'
import { useApi } from '../lib/query'
import type { Page } from '../lib/types'
import { ChoiceList, useChoices } from './ChoiceList'
import { Menu } from './Menu'

type Props = {
  label: string
  source: string
  /** The same list without limits, to find the name of the one chosen. */
  all: string
  option: (row: never) => Choice
  value: string
  onChange: (choice: Choice | null) => void
}

/** A filter for lists too long for a plain menu. Nothing is read until it is opened. */
export function Choose({ label, source, all, option, value, onChange }: Props) {
  // The address holds only an id, so ask for its name.
  const { data } = useApi<Page<never>>(value ? withQuery(all, `id=${value}`) : null)
  const [first] = data?.results ?? []
  const name = value ? (first ? option(first).label : '…') : 'all'
  return (
    <div className="max-sm:w-full">
      <Menu name={`${label}: ${name}`} className={`input w-auto max-w-60 ${value ? 'border-violet' : ''}`} label={<span className="truncate">{value ? name : `${label}: all`}</span>}>
        <SearchChoices label={label} source={source} option={option} value={value} none="All" onChange={onChange} />
      </Menu>
    </div>
  )
}

/** A search box and what it finds. Put it inside a menu, so that it is read only when the menu opens. */
export function SearchChoices({ label, source, option, value, none, onChange }: Omit<Props, 'all' | 'onChange'> & { none?: string; onChange?: Props['onChange'] }) {
  const choices = useChoices(source, option)
  return (
    <div>
      <input type="search" autoFocus aria-label={`Search ${label.toLowerCase()}`} placeholder="Type to search" className="input mb-1" value={choices.text} onChange={(e) => choices.type(e.target.value)} />
      <ChoiceList choices={choices} value={value} none={none} onPick={(choice) => onChange?.(choice)} />
    </div>
  )
}
