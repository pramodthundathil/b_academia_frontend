import { useState } from 'react'
import { money } from '../../lib/format'
import { monthName } from '../hr/options'
import type { AccountsDashboard } from './types'

const SERIES = [{ key: 'income', label: 'Income', fill: 'bg-violet' }, { key: 'expense', label: 'Expenses', fill: 'bg-coral' }] as const
const short = (month: string) => monthName(month).slice(0, 3)
/** Round steps for the lines behind the bars: 1, 2, 2.5 or 5 times a power of ten. */
export function topOf(most: number): number {
  if (most <= 0) return 1
  const unit = 10 ** Math.floor(Math.log10(most))
  return unit * ([1, 2, 2.5, 5, 10].find((n) => n * unit >= most) ?? 10)
}
const brief = (n: number) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

/** Income beside expenses for each month. The same numbers are in a table for who cannot use the picture. */
export function MonthChart({ months }: { months: NonNullable<AccountsDashboard['months']> }) {
  const [at, setAt] = useState<number | null>(null)
  const top = topOf(Math.max(...months.flatMap((m) => [Number(m.income), Number(m.expense)])))
  const shown = at === null ? null : months[at]
  return (
    <div className="p-5">
      <div className="flex min-h-10 flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <ul className="flex gap-4 text-ink-2">{SERIES.map((s) => <li key={s.key} className="flex items-center gap-2"><span className={`size-2.5 rounded-sm ${s.fill}`} />{s.label}</li>)}</ul>
        <p aria-live="polite" className="text-ink-2 tabular-nums">{shown ? <><span className="font-medium text-ink">{monthName(shown.month)}</span>: {money(shown.income)} in, {money(shown.expense)} out</> : 'Point at a month to see its numbers.'}</p>
      </div>
      <div className="relative mt-3 ml-11 h-44">
        {[1, 0.5, 0].map((part) => (
          <div key={part} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${part * 100}%` }}>
            <span className="absolute -top-2 right-full mr-2 text-xs text-ink-2 tabular-nums">{brief(top * part)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex">
          {months.map((m, n) => (
            <button key={m.month} type="button" aria-label={`${monthName(m.month)}: income ${money(m.income)}, expenses ${money(m.expense)}`} className={`flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 rounded-t-md ${at === n ? 'bg-canvas' : ''}`} onPointerEnter={() => setAt(n)} onPointerLeave={() => setAt(null)} onFocus={() => setAt(n)} onBlur={() => setAt(null)} onClick={() => setAt(n)}>
              {SERIES.map((s) => <span key={s.key} className={`w-full max-w-3 rounded-t ${s.fill}`} style={{ height: `${(Math.max(0, Number(m[s.key])) / top) * 100}%` }} />)}
            </button>
          ))}
        </div>
      </div>
      <div aria-hidden className="mt-1.5 ml-11 flex text-xs text-ink-2">{months.map((m) => <span key={m.month} className="min-w-0 flex-1 text-center">{short(m.month)}</span>)}</div>
      <details className="mt-4">
        <summary className="link cursor-pointer">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-xs text-ink-2"><tr><th scope="col" className="py-1.5 font-medium">Month</th><th scope="col" className="py-1.5 text-right font-medium">Income</th><th scope="col" className="py-1.5 text-right font-medium">Expenses</th></tr></thead>
          <tbody className="divide-y divide-line border-t border-line">{months.map((m) => <tr key={m.month}><th scope="row" className="py-1.5 font-normal">{monthName(m.month)}</th><td className="py-1.5 text-right">{money(m.income)}</td><td className="py-1.5 text-right">{money(m.expense)}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  )
}
