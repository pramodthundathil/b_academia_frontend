import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { ApiError, messageOf } from '../lib/api'
import { label } from '../lib/format'
import { arrives, leaves } from '../lib/motion'
import { Link } from 'react-router'
import { Avatar } from './Brand'
import type { IconName } from './icons'
import { Icon } from './icons'

const TONES: Record<string, string> = {
  active: 'bg-ok-bg text-ok',
  published: 'bg-ok-bg text-ok',
  completed: 'bg-ok-bg text-ok',
  paid: 'bg-ok-bg text-ok',
  waived: 'bg-ok-bg text-ok',
  free: 'bg-ok-bg text-ok',
  invited: 'bg-warn-bg text-warn',
  pending: 'bg-warn-bg text-warn',
  partial: 'bg-warn-bg text-warn',
  frozen: 'bg-warn-bg text-warn',
  trial: 'bg-warn-bg text-warn',
  issued: 'bg-warn-bg text-warn',
  past_due: 'bg-bad-bg text-bad',
  suspended: 'bg-bad-bg text-bad',
  revoked: 'bg-bad-bg text-bad',
  expired: 'bg-bad-bg text-bad',
  overdue: 'bg-bad-bg text-bad',
  graded: 'bg-ok-bg text-ok',
  marked: 'bg-ok-bg text-ok',
  approved: 'bg-ok-bg text-ok',
  submitted: 'bg-warn-bg text-warn',
  requested: 'bg-warn-bg text-warn',
  started: 'bg-warn-bg text-warn',
  returned: 'bg-bad-bg text-bad',
  declined: 'bg-bad-bg text-bad',
  missed: 'bg-bad-bg text-bad',
  cooldown: 'bg-warn-bg text-warn',
  scheduled: 'bg-lilac text-link',
  live: 'bg-ok text-white before:animate-pulse',
  ended: 'bg-neutral-bg text-neutral',
  cancelled: 'bg-bad-bg text-bad',
  present: 'bg-ok-bg text-ok',
  joined: 'bg-ok-bg text-ok',
  left_early: 'bg-warn-bg text-warn',
  absent: 'bg-bad-bg text-bad',
  not_joined: 'bg-neutral-bg text-neutral',
  connected: 'bg-ok-bg text-ok',
  call_back: 'bg-lilac text-link',
  no_answer: 'bg-warn-bg text-warn',
  busy: 'bg-warn-bg text-warn',
  switched_off: 'bg-warn-bg text-warn',
  wrong_number: 'bg-bad-bg text-bad',
  open: 'bg-lilac text-link',
  draft: 'bg-lilac text-link',
  won: 'bg-ok-bg text-ok',
  lost: 'bg-bad-bg text-bad',
}

/** Clearer words than the stored value. */
const NAMES: Record<string, string> = { live: 'Live now', scheduled: 'Upcoming' }

export function Badge({ value, children }: { value: string; children?: ReactNode }) {
  const tone = TONES[value] ?? 'bg-neutral-bg text-neutral'
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap before:size-1.5 before:rounded-full before:bg-current ${tone}`}>{children ?? NAMES[value] ?? label(value)}</span>
}

export function PageHead({ title, beside, note, children }: { title: ReactNode; /** Something to press, next to the title. */ beside?: ReactNode; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="min-w-0 text-2xl break-words sm:text-[1.75rem]">{title}</h1>
          {beside}
        </div>
        {note && <p className="mt-1 text-ink-2">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  )
}

/** A link back to the list this came from. */
export function Crumb({ to, children }: { to: string; children: ReactNode }) {
  return (
    <p>
      <Link to={to} className="crumb">
        <Icon name="back" className="size-4" /> {children}
      </Link>
    </p>
  )
}

/** A picture, a name, and a line about them. */
export function Who({ name, to, note }: { name: string; to?: string; note?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} />
      <div className="min-w-0">
        {to ? (
          <Link to={to} className="font-medium break-words text-ink hover:text-link hover:underline">
            {name}
          </Link>
        ) : (
          <span className="font-medium break-words">{name}</span>
        )}
        {note && <p className="text-xs break-words text-ink-2">{note}</p>}
      </div>
    </div>
  )
}

/** The small cut-corner square that holds an icon. */
export function Tile({ icon, className = 'size-11 bg-lilac text-link' }: { icon: IconName; className?: string }) {
  return (
    <span className={`notch inline-flex shrink-0 items-center justify-center ${className}`}>
      <Icon name={icon} />
    </span>
  )
}

/** A boxed part of a page, with a heading. */
export function Panel({ title, icon, action, children, className = '' }: { title: string; icon?: IconName; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-0 ${className}`}>
      <header className="flex min-h-14 items-center gap-3 border-b border-line px-5 py-2">
        {icon && <Icon name={icon} className="size-5 text-link" />}
        <h2 className="min-w-0 flex-1 text-base">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  )
}

export function Loading() {
  return (
    <div ref={arrives} role="status" aria-label="Loading" className="space-y-5">
      <div className="space-y-2.5">
        <div className="shade h-7 w-56" />
        <div className="shade h-4 w-80 max-w-full" />
      </div>
      <div className="card space-y-4">
        <div className="shade h-4 w-1/3" />
        <div className="shade h-4" />
        <div className="shade h-4 w-2/3" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card h-32" />
        <div className="card h-32" />
      </div>
    </div>
  )
}

/** The shape of a list, while it loads. */
export function RowsLoading({ cards }: { cards?: boolean }) {
  return cards ? (
    <div ref={arrives} role="status" aria-label="Loading" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((n) => (
        <div key={n} className="card space-y-3">
          <div className="shade h-5 w-2/3" />
          <div className="shade h-4" />
          <div className="shade h-4 w-1/2" />
          <div className="shade h-10 w-28" />
        </div>
      ))}
    </div>
  ) : (
    <div ref={arrives} role="status" aria-label="Loading" className="card divide-y divide-line p-0">
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <div key={n} className="flex items-center gap-4 px-5 py-4">
          <div className="shade size-10 rounded-full" />
          <div className="shade h-4 flex-1" />
          <div className="shade hidden h-4 w-24 sm:block" />
          <div className="shade h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function Empty({ icon = 'inbox', children }: { icon?: IconName; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-5 py-10 text-center text-ink-2">
      <Tile icon={icon} />
      <p className="max-w-sm">{children}</p>
    </div>
  )
}

export function Failed({ error, retry }: { error: unknown; retry?: () => void }) {
  const status = error instanceof ApiError ? error.status : 0
  const text = status === 404 ? 'This was not found.' : messageOf(error)
  return (
    <div role="alert" className="card flex flex-col items-center gap-3 py-10 text-center">
      <Tile icon="alert" className="size-11 bg-bad-bg text-bad" />
      <p>{text}</p>
      {retry && status !== 403 && status !== 404 && (
        <button type="button" className="btn-plain" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  )
}

type Result<T> = { data: T | undefined; error: unknown; refetch: () => unknown }

/** Loading and error screens for anything read from the API. */
export function Loaded<T>({ query, children }: { query: Result<T>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return children(query.data)
  if (query.error) return <Failed error={query.error} retry={() => query.refetch()} />
  return <Loading />
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => leaves(ref.current), [])
  useEffect(() => {
    ref.current?.showModal()
    // Start in the first box to fill in, not on the close button.
    ref.current?.querySelector<HTMLElement>('input:not([type=checkbox], [type=file], :disabled), select, textarea')?.focus()
  }, [])
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose() }} onClose={onClose} aria-label={title} className="window text-left font-normal whitespace-normal w-[min(36rem,calc(100vw-2rem))] rounded-card bg-white p-0 text-ink shadow-pop max-sm:mb-0 max-sm:w-full max-sm:max-w-full max-sm:rounded-b-none">
      <div className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-line bg-white px-6 py-4">
        <h2 className="min-w-0 text-lg break-words">{title}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="btn-icon -mr-2">
          <Icon name="close" />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  )
}

export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]">
      {items.map(([term, value]) => (
        <div key={term}>
          <dt className="text-xs text-ink-2">{term}</dt>
          <dd className="mt-0.5 font-medium break-words">{value || '–'}</dd>
        </div>
      ))}
    </dl>
  )
}
