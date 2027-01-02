import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { IconName } from '../../components/icons'
import { Panel, Tile } from '../../components/ui'
import { spent } from '../../lib/format'
import { useMe } from '../../lib/session'
import type { EmployeePerformance, Performance, PerformanceStep, Ranking } from '../../lib/types'
import type { Period } from './period'
import { changed, dayName, periodFrom, presets, todayIn } from './period'

/** The pieces that the leaderboard and the page of one employee share. */

/** The days on screen. They are in the address, so a link or a reload shows the same ones. */
export function usePeriod() {
  const today = todayIn(useMe().academy.timezone)
  const [params, setParams] = useSearchParams()
  const period = periodFrom(params, today)
  const choose = (next: Period) =>
    setParams(
      (old) => {
        const now = new URLSearchParams(old)
        now.delete('page')
        now.set('from', next.from)
        now.set('to', next.to)
        return now
      },
      { replace: true },
    )
  return { today, period, query: `from=${period.from}&to=${period.to}`, choose }
}

export function PeriodPicker({ today, period, choose }: Omit<ReturnType<typeof usePeriod>, 'query'>) {
  return (
    <div role="group" aria-label="Period" className="mb-6 flex flex-wrap items-center gap-3">
      <div className="pills">
        {presets(today).map((p) => (
          <button key={p.label} type="button" className="pill" aria-current={p.from === period.from && p.to === period.to ? 'true' : undefined} onClick={() => choose({ from: p.from, to: p.to })}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Day label="From" value={period.from} max={today} onChange={(day) => changed(period, 'from', day, today)} onPick={choose} />
        <Day label="To" value={period.to} max={today} onChange={(day) => changed(period, 'to', day, today)} onPick={choose} />
      </div>
    </div>
  )
}

function Day({ label, value, max, onChange, onPick }: { label: string; value: string; max: string; onChange: (day: string) => Period | null; onPick: (p: Period) => void }) {
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  // Changed by a button or the other box: show that.
  if (value !== seen) {
    setSeen(value)
    setText(value)
  }
  return (
    <label className="flex items-center gap-2 text-ink-2">
      {label}
      <input
        type="date"
        className="input w-auto text-ink"
        value={text}
        max={max}
        onChange={(e) => {
          setText(e.target.value)
          const next = onChange(e.target.value)
          if (next) onPick(next)
        }}
        onBlur={() => setText(value)}
      />
    </label>
  )
}

const rate = (percent: number | null) => (percent === null ? '–' : `${percent}%`)

/** What can be ranked. The same as RANKS in crm/performance.py; the first is the usual one. */
export const RANKS: { value: Ranking; label: string; items: string }[] = [
  { value: 'joined', label: 'Joined', items: 'list=closed&show=won' },
  { value: 'conversion', label: 'Conversion', items: 'list=closed' },
  { value: 'calls', label: 'Calls', items: 'list=calls' },
  { value: 'connected', label: 'Connected', items: 'list=calls&status=connected' },
  { value: 'follow_ups', label: 'Follow-ups', items: 'list=follow-ups' },
]

/** Each number opens what it counts. `to` makes the address of a list. */
export function Numbers({ numbers: n, to }: { numbers: Performance['numbers']; to: (items: string) => string }) {
  return (
    <section aria-label="Summary" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure to={to('list=calls')} icon="phone" label="Calls" value={n.calls} note={n.minutes ? `${spent(n.minutes * 60)} talking` : 'No minutes logged'} />
      <Figure to={to('list=calls&status=connected')} icon="check" label="Connected" value={n.connected} note={n.connected_percent === null ? 'No calls' : `${n.connected_percent}% of calls`} />
      <Figure to={to('list=follow-ups')} icon="calendar" label="Follow-ups done" value={n.follow_ups} note={n.late ? `${n.late} late` : n.follow_ups ? 'All on time' : 'None yet'} />
      <Figure to={to('list=new')} icon="users" label="New leads" value={n.new_leads} note="Added in these days" />
      <Figure to={to('list=closed&show=won')} icon="award" label="Joined" value={n.joined} note={n.joined_with_nobody ? `${n.joined_with_nobody} given to nobody` : 'Became students'} />
      <Figure to={to('list=closed&show=lost')} icon="close" label="Lost" value={n.lost} note="Closed without joining" />
      <Figure to={to('list=closed')} icon="chart" label="Conversion" value={rate(n.conversion)} note={n.conversion === null ? 'No leads closed' : `${n.joined} of ${n.joined + n.lost} closed leads`} />
    </section>
  )
}

function Figure({ to, icon, label, value, note }: { to: string; icon: IconName; label: string; value: number | string; note: string }) {
  return (
    <Link to={to} className="card-link flex items-center gap-3 p-4">
      <Tile icon={icon} className="size-10 bg-lilac text-link max-sm:hidden" />
      <span className="min-w-0">
        <span className="block text-xs text-ink-2">{label}</span>
        <span className="block font-display text-xl font-semibold tabular-nums">{value}</span>
        <span className="block text-xs text-ink-2">{note}</span>
      </span>
    </Link>
  )
}

/** Where one person stands among everyone who works with leads. */
export function Ranks({ title, people, ranks, to }: Pick<EmployeePerformance, 'people' | 'ranks'> & { title: string; to: (rank: (typeof RANKS)[number]) => string }) {
  return (
    <Panel title={title} icon="award" action={<span className="text-ink-2">Out of {people} {people === 1 ? 'person' : 'people'}</span>} className="mb-6">
      <ul className="grid grid-cols-2 gap-1 p-3 sm:grid-cols-5">
        {RANKS.map((r) => (
          <li key={r.value}>
            <Link to={to(r)} className="block rounded-xl px-3 py-2.5 hover:bg-canvas">
              <span className="block text-xs text-ink-2">{r.label}</span>
              <span className="block font-display text-xl font-semibold tabular-nums">{ranks[r.value] === null ? '–' : `#${ranks[r.value]}`}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

const EACH = { day: 'each day', week: 'each week', month: 'each month' }

/** Calls, and below it on a scale of its own, leads that joined. */
export function Trend({ unit, trend }: Pick<Performance, 'unit' | 'trend'>) {
  const name = (step: PerformanceStep) => (unit === 'week' ? `Week from ${dayName(step.start)}` : unit === 'month' ? new Date(step.start).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : dayName(step.start, true))
  return (
    <div className="mb-6 grid items-start gap-6 xl:grid-cols-2">
      <Panel title={`Calls ${EACH[unit]}`} icon="phone">
        <Columns trend={trend} name={name} value={(s) => s.calls} says={(s) => `${s.calls} ${s.calls === 1 ? 'call' : 'calls'}, ${s.connected} connected`} />
      </Panel>
      <Panel title={`Joined ${EACH[unit]}`} icon="award">
        <Columns trend={trend} name={name} value={(s) => s.joined} says={(s) => `${s.joined} joined`} />
      </Panel>
    </div>
  )
}

function Columns({ trend, name, value, says }: { trend: PerformanceStep[]; name: (s: PerformanceStep) => string; value: (s: PerformanceStep) => number; says: (s: PerformanceStep) => string }) {
  const [at, setAt] = useState<number | null>(null)
  const most = Math.max(0, ...trend.map(value))
  const on = at === null ? undefined : trend[at]
  return (
    <div className="p-5">
      <p className="mb-3 min-h-5 text-ink-2">
        {on ? (
          <>
            <span className="font-medium text-ink">{says(on)}</span>, {name(on)}
          </>
        ) : most ? (
          `Most: ${most}. Point at a bar to see its numbers.`
        ) : (
          'None in these days.'
        )}
      </p>
      <ul className="flex h-32 items-stretch border-b border-line" onPointerLeave={() => setAt(null)}>
        {trend.map((s, n) => (
          <li key={s.start} className="flex min-w-0 flex-1 justify-center">
            <button type="button" aria-label={`${name(s)}: ${says(s)}`} className="flex w-full items-end justify-center px-px" onPointerEnter={() => setAt(n)} onFocus={() => setAt(n)} onBlur={() => setAt(null)} onClick={() => setAt(n)}>
              <span className={`block w-full max-w-6 rounded-t bg-link transition-opacity ${at !== null && at !== n ? 'opacity-50' : ''}`} style={{ height: value(s) ? `max(3px, ${(value(s) / most) * 100}%)` : 0 }} />
            </button>
          </li>
        ))}
      </ul>
      <p aria-hidden className="mt-2 flex justify-between text-xs text-ink-2">
        <span>{dayName(trend[0].start)}</span>
        {trend.length > 1 && <span>{dayName(trend[trend.length - 1].start)}</span>}
      </p>
    </div>
  )
}
