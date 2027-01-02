import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { act } from '../../components/toast'
import { download } from '../../lib/download'
import { money } from '../../lib/format'
import type { Choice } from '../../lib/choices'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Page } from '../../lib/types'
import { day } from '../hr/options'
import type { Head, Ledger, LedgerKind, Line, VoucherType, Year } from './types'

export const TYPES: { value: VoucherType; label: string; note: string }[] = [
  { value: 'payment', label: 'Payment', note: 'Money goes out. Debit what it is for, credit cash or bank.' },
  { value: 'receipt', label: 'Receipt', note: 'Money comes in. Debit cash or bank, credit where it came from.' },
  { value: 'journal', label: 'Journal', note: 'No money moves, such as a bill to pay later.' },
  { value: 'contra', label: 'Contra', note: 'Between your own cash and bank. Debit where it goes, credit where it came from.' },
]
export const ENTRY_TYPES = [...TYPES, { value: 'opening', label: 'Opening balance' }, { value: 'closing', label: 'Year closing' }]
export const KINDS: { value: LedgerKind; label: string }[] = [
  { value: 'asset', label: 'Assets' },
  { value: 'liability', label: 'Liabilities' },
  { value: 'equity', label: 'Equity and funds' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expenses' },
]
export const TONE: Record<string, string> = { waiting: 'pending', posted: 'paid', reversed: 'ended', cancelled: 'ended', approved: 'scheduled' }

export const ledgerChoice = (l: Ledger): Choice => ({ value: l.id, label: l.name, note: `${l.code} · ${l.group_name}` })
export const ALL_LEDGERS = '/accounts/ledgers/'
export const LEDGERS = '/accounts/ledgers/?active=1'
/** What a bill or an invoice can be for. */
export const LINE_LEDGERS = '/accounts/ledgers/?active=1&lines=1'
export const MONEY_LEDGERS = '/accounts/ledgers/?active=1&money=1'

/** A balance as accountants write it: 500 Dr or 500 Cr. */
export function side(value: string | number): string {
  const n = Number(value)
  return n ? `${money(Math.abs(n))} ${n > 0 ? 'Dr' : 'Cr'}` : money(0)
}
/** An amount, or a dash for nothing. */
export const some = (value: string | number) => (Number(value) ? money(value) : '–')

/** Debit and credit lines of a voucher or an entry. */
export function VoucherLines({ of: v }: { of: { lines: Line[] } }) {
  const sum = (key: 'debit' | 'credit') => v.lines.reduce((n, l) => n + Math.round(Number(l[key]) * 100), 0) / 100
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="text-xs text-ink-2">
          <tr><th scope="col" className="py-2 pr-4 font-medium">Ledger</th><th scope="col" className="py-2 pr-4 text-right font-medium">Debit</th><th scope="col" className="py-2 text-right font-medium">Credit</th></tr>
        </thead>
        <tbody className="divide-y divide-line border-y border-line tabular-nums">
          {v.lines.map((l, n) => (
            <tr key={n}>
              <td className="py-2.5 pr-4">{l.name}{l.detail && <span className="block text-xs text-ink-2">{l.detail}</span>}</td>
              <td className="py-2.5 pr-4 text-right whitespace-nowrap">{Number(l.debit) ? money(l.debit) : ''}</td>
              <td className="py-2.5 text-right whitespace-nowrap">{Number(l.credit) ? money(l.credit) : ''}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="font-medium tabular-nums">
          <tr><th scope="row" className="py-2.5 pr-4 font-medium">Total</th><td className="py-2.5 pr-4 text-right whitespace-nowrap">{money(sum('debit'))}</td><td className="py-2.5 text-right whitespace-nowrap">{money(sum('credit'))}</td></tr>
        </tfoot>
      </table>
    </div>
  )
}

/** The days a page is about, kept in its address. Nothing chosen is this financial year until today. */
export function usePeriod() {
  const [params, setParams] = useSearchParams()
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const query = new URLSearchParams()
  if (from) query.set('from', from)
  if (to) query.set('to', to)
  const set = (changes: Record<string, string>) =>
    setParams((old) => {
      const next = new URLSearchParams(old)
      next.delete('page')
      for (const [key, value] of Object.entries(changes)) if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })
  return { from, to, query, set }
}
export const withPeriod = (url: string, query: URLSearchParams, more: Record<string, string> = {}) => {
  const all = new URLSearchParams([...query, ...Object.entries(more)])
  return all.size ? `${url}?${all}` : url
}

export function Period({ children, onlyEnd }: { children?: ReactNode; /** For what is true on one day, such as a balance sheet. */ onlyEnd?: boolean }) {
  const { from, to, set } = usePeriod()
  const { data } = useApi<Page<Year>>('/accounts/years/?page_size=100')
  const now = data?.results.find((y) => (!from && !to ? y === data.results[0] : y.first === from && y.last === to))
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <label className="block">
        <span className="mb-1 block text-xs text-ink-2">Financial year</span>
        <select className="input w-auto" value={now?.id ?? ''} onChange={(e) => {
          const y = data?.results.find((x) => x.id === e.target.value)
          if (y) set(y === data?.results[0] ? { from: '', to: '' } : { from: y.first, to: y.last })
        }}>
          {!now && <option value="">Other days</option>}
          {data?.results.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
        </select>
      </label>
      {!onlyEnd && <label className="block"><span className="mb-1 block text-xs text-ink-2">From</span><input type="date" className="input w-auto" value={from} onChange={(e) => set({ from: e.target.value })} /></label>}
      <label className="block"><span className="mb-1 block text-xs text-ink-2">{onlyEnd ? 'On' : 'Until'}</span><input type="date" className="input w-auto" value={to} onChange={(e) => set({ to: e.target.value })} /></label>
      {children && <div className="flex flex-wrap gap-2 sm:ml-auto">{children}</div>}
    </div>
  )
}

export function FileButton({ path }: { path: string }) {
  if (!useCan()('books.export')) return null
  return <button type="button" className="btn-plain" onClick={() => void act(() => download(`${path}${path.includes('?') ? '&' : '?'}file=1`), 'File downloaded')}>Download for Excel</button>
}
export const PrintButton = () => <button type="button" className="btn-plain" onClick={() => window.print()}>Print or save as PDF</button>
export const spanText = (from: string, to: string) => `${day(from)} to ${day(to)}`

// --- GST
export const HEADS: { key: Head; label: string }[] = [{ key: 'cgst', label: 'CGST' }, { key: 'sgst', label: 'SGST' }, { key: 'igst', label: 'IGST' }]
export const percent = (rate: string | number) => `${Number(rate)}%`
