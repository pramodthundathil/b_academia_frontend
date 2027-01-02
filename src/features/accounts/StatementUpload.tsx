import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { saved, toast } from '../../components/toast'
import { Details, Panel } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { money } from '../../lib/format'
import { day } from '../hr/options'
import { spanText } from './parts'
import type { Look, Part } from './types'

const PARTS: { value: Part; label: string }[] = [
  { value: 'day', label: 'Date' },
  { value: 'text', label: 'Description' },
  { value: 'reference', label: 'Reference or cheque no.' },
  { value: 'out', label: 'Money out (debit)' },
  { value: 'in', label: 'Money in (credit)' },
  { value: 'amount', label: 'Amount, both ways' },
  { value: 'side', label: 'Dr or Cr' },
  { value: 'balance', label: 'Balance' },
]
type Columns = Look['columns']

/** Each part is in one column. An amount is in one column for both ways, or in two. */
function put(columns: Columns, at: number, part: Part | ''): Columns {
  const gone: Part[] = part === 'amount' ? ['in', 'out'] : part === 'in' || part === 'out' ? ['amount', 'side'] : []
  const kept = Object.entries(columns).filter(([key, n]) => n !== at && key !== part && !gone.includes(key as Part))
  return Object.fromEntries(part ? [...kept, [part, at]] : kept)
}

/** Choose a file, see what was understood, correct it, and only then keep it. */
export function StatementUpload({ ledger }: { ledger: string }) {
  const setParams = useSearchParams()[1]
  const [file, setFile] = useState<File | null>(null)
  const [seen, setSeen] = useState<Look | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const bodyOf = (of: File, head?: number, columns?: Columns) => {
    const body = new FormData()
    body.append('ledger', ledger)
    body.append('file', of)
    if (head !== undefined) body.append('head', String(head))
    if (columns) body.append('columns', JSON.stringify(columns))
    return body
  }
  const look = async (of: File, head?: number, columns?: Columns) => {
    setBusy(true)
    setProblem('')
    try {
      setSeen(await api.post<Look>('/accounts/bank-statements/look/', bodyOf(of, head, columns)))
    } catch (error) {
      setProblem(messageOf(error))
    }
    setBusy(false)
  }
  const keep = async () => {
    if (!file || !seen) return
    setBusy(true)
    setProblem('')
    try {
      const made = await api.post<{ added: number; matched: number }>('/accounts/bank-statements/', bodyOf(file, seen.head, seen.columns))
      setParams({})
      await saved(`${made.added} rows added, and ${made.matched} of them matched by themselves.`)
    } catch (error) {
      setProblem(messageOf(error))
      setBusy(false)
      toast('The statement was not added.', true)
    }
  }
  const c = seen?.columns ?? {}
  const isReady = c.day !== undefined && (c.amount !== undefined || (c.in !== undefined && c.out !== undefined))
  const fresh = seen ? seen.count - seen.known : 0
  return (
    <div className="space-y-6">
      <section className="card max-w-3xl space-y-3 p-5 sm:p-6">
        <h2 className="text-lg">Add a bank statement</h2>
        <p className="text-ink-2">Download it from your bank’s website as Excel (.xlsx) or CSV, and choose it here. Rows that are here already are not added twice, so the days may overlap. An old .xls file must be saved as .xlsx first, and a PDF cannot be read.</p>
        <label className="block">
          <span className="sr-only">Bank statement</span>
          <input type="file" accept=".csv,.txt,.tsv,.xlsx" className="input" disabled={busy} onChange={(e) => { const [of] = e.target.files ?? []; setSeen(null); setFile(of ?? null); if (of) void look(of) }} />
        </label>
        {busy && <p role="status" className="text-ink-2">Please wait…</p>}
        {problem && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-bad">{problem}</p>}
      </section>
      {file && seen && (
        <Panel title="Is this right?" icon="eye">
          <div className="space-y-5 p-5">
            <p className="text-ink-2">Check what each column is. Change it above the column if it was understood wrongly.</p>
            {seen.before.length > 0 && <p className="text-xs break-words text-ink-2">Above the table: {seen.before.join(' / ')}</p>}
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-xs">
                <thead className="bg-canvas">
                  <tr>{seen.names.map((name, n) => (
                    <th key={n} scope="col" className="min-w-36 p-2 align-bottom font-medium">
                      <select aria-label={`Column ${n + 1}, ${name || 'no name'}`} className="input mb-1 py-1.5 text-xs" disabled={busy} value={PARTS.find((p) => c[p.value] === n)?.value ?? ''} onChange={(e) => void look(file, seen.head, put(c, n, e.target.value as Part | ''))}>
                        <option value="">Not used</option>
                        {PARTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </select>
                      {name || '–'}
                    </th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-line">{seen.rows.map((r, n) => <tr key={n}>{seen.names.map((_, m) => <td key={m} className="p-2 align-top break-words">{r[m]}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <label className="flex flex-wrap items-center gap-3"><span className="text-ink-2">The column names are in row</span><input type="number" min={1} max={60} className="input w-20" disabled={busy} defaultValue={seen.head + 1} key={seen.head} onBlur={(e) => { const at = Number(e.target.value) - 1; if (at >= 0 && at !== seen.head) void look(file, at, c) }} /></label>
            {!isReady ? <p className="rounded-xl bg-warn-bg px-4 py-3">Choose the column with the date, and those with the money in and out.</p> : !seen.count ? <p className="rounded-xl bg-warn-bg px-4 py-3">No movement was found with these columns.</p> : (
              <>
                <Details items={[['Days', spanText(seen.first!, seen.last!)], ['Rows', `${seen.count}${seen.known ? `, of which ${seen.known} are here already` : ''}`], ['Money in', money(seen.money_in)], ['Money out', money(seen.money_out)], ['Balance at the end', seen.closing === null ? 'Not in the file' : money(seen.closing)]]} />
                {seen.wrong_on && <p className="rounded-xl bg-warn-bg px-4 py-3">The balance does not follow from the amounts on {day(seen.wrong_on)}. Check the columns. If they are right, some rows may be missing from the file.</p>}
                {seen.skipped > 0 && <p className="text-ink-2">{seen.skipped} other {seen.skipped === 1 ? 'row has' : 'rows have'} no date or no amount, such as totals, and {seen.skipped === 1 ? 'is' : 'are'} left out.</p>}
                <div className="flex justify-end"><button type="button" className="btn-main max-sm:flex-1" disabled={busy || !fresh} onClick={() => void keep()}>{fresh ? `Add ${fresh} ${fresh === 1 ? 'row' : 'rows'}` : 'Everything is here already'}</button></div>
              </>
            )}
          </div>
        </Panel>
      )}
    </div>
  )
}
