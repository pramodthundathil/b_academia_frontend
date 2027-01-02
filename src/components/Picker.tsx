import type { KeyboardEvent, Ref } from 'react'
import { useEffect, useRef, useState } from 'react'
import { type Choice, withQuery } from '../lib/choices'
import { useApi } from '../lib/query'
import type { Page } from '../lib/types'
import { ChoiceList, useChoices } from './ChoiceList'
import { Icon } from './icons'

type Props = {
  id: string
  /** The list to choose from. Give a `key` too when this can change. */
  source: string
  option: (row: never) => Choice
  value: string
  /** Also gives the whole row, for what depends on it. */
  onChange: (value: string, row?: never) => void
  /** The name of the value it starts with, when known. Otherwise it is looked up. */
  shown?: string
  /** What choosing nothing is called. Leave out when something must be chosen. */
  none?: string
  disabled?: boolean
  ref?: Ref<HTMLInputElement>
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/** A dropdown over a list of any length. Nothing is read until it is opened; each letter typed narrows it. */
export function Picker({ id, source, option, value, onChange, shown, none, disabled, ref, ...aria }: Props) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [chosen, setChosen] = useState<{ value: string; label: string } | null>(value && shown ? { value, label: shown } : null)
  const box = useRef<HTMLDivElement>(null)
  // Enter was pressed before the answer to the last letters came. The first match is taken when it does.
  const early = useRef(false)
  const choices = useChoices(open ? source : null, option)
  const { data } = useApi<Page<never>>(value && chosen?.value !== value ? withQuery(source, `id=${value}`) : null)
  const [found] = data?.results ?? []
  const label = !value ? '' : chosen?.value === value ? chosen.label : found ? option(found).label : '…'

  const show = () => {
    if (open) return
    choices.type('')
    setActive(-1)
    early.current = false
    setOpen(true)
  }
  const pick = (choice: Choice | null, row?: never) => {
    setChosen(choice)
    setOpen(false)
    onChange(choice?.value ?? '', row)
  }

  useEffect(() => {
    if (!open) return
    const away = (e: Event) => !box.current?.contains(e.target as Node) && !early.current && setOpen(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('focusin', away)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('focusin', away)
    }
  }, [open])

  const rows = choices.rows ?? []
  useEffect(() => {
    if (!open || !early.current || choices.isOld || !choices.rows) return
    early.current = false
    const [first] = choices.rows
    if (first) pick(first.choice, first.row)
    else if (!box.current?.contains(document.activeElement)) setOpen(false)
  })
  const press = (e: KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', ' '].includes(e.key)) {
        e.preventDefault()
        show()
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) show()
      return
    }
    if (e.key === 'Escape') {
      // Only the list, not the window around it.
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      if (rows.length) setActive(active < 0 ? (step > 0 ? 0 : rows.length - 1) : (active + step + rows.length) % rows.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const at = rows[active < 0 && choices.text.trim() ? 0 : active]
      if (choices.isOld || !choices.rows) early.current = active < 0 && !!choices.text.trim()
      else if (at) pick(at.choice, at.row)
    }
  }

  return (
    <div ref={box}>
      <div className="relative">
        <input
          id={id}
          ref={ref}
          {...aria}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? `${id}-list` : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 && rows[active] ? `${id}-list-${active}` : undefined}
          autoComplete="off"
          disabled={disabled}
          className="input cursor-pointer truncate pr-10"
          placeholder={open ? label || 'Type to search' : (none ?? 'Choose…')}
          value={open ? choices.text : label}
          onClick={show}
          onKeyDown={press}
          onChange={(e) => {
            setOpen(true)
            setActive(-1)
            early.current = false
            choices.type(e.target.value)
          }}
        />
        <Icon name="down" className={`pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-2 transition ${open ? 'rotate-180' : ''}`} />
      </div>
      {open && (
        // Pressing here leaves the keyboard in the box above.
        <div className="unfold mt-1 rounded-xl border border-line bg-white p-1" onMouseDown={(e) => e.preventDefault()}>
          <ChoiceList choices={choices} value={value} none={none} onPick={pick} id={`${id}-list`} active={active} />
        </div>
      )}
    </div>
  )
}
