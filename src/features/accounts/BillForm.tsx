import { Fragment, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Icon } from '../../components/icons'
import { Picker } from '../../components/Picker'
import { saved } from '../../components/toast'
import { Crumb, Loaded, PageHead } from '../../components/ui'
import { api, ApiError, messageOf } from '../../lib/api'
import type { Page } from '../../lib/types'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { todayBox } from '../hr/options'
import type { Split } from './lines'
import { amountOf, isSameState, later, paise, roundingOf, splitOf } from './lines'
import { HEADS, ledgerChoice, LINE_LEDGERS } from './parts'
import type { Bill, BillKind, Books, Party, TaxCode } from './types'

const WORDS = {
  bill: { url: '/accounts/bills/', parties: '/accounts/vendors/', party: 'Vendor', title: 'Enter a bill', edit: 'Change bill', list: 'Bills', note: 'Copy it from the vendor’s bill. It is paid only after it is approved.', on: 'What it is for', ledger: 'Expense' },
  invoice: { url: '/accounts/invoices/', parties: '/accounts/customers/', party: 'Customer', title: 'New invoice', edit: 'Change invoice', list: 'Invoices', note: 'Save it first and check it. It gets its number when you issue it.', on: 'What they pay for', ledger: 'Income' },
}
type Row = { key: number; ledger: string; shown: string; detail: string; quantity: string; rate: string; tax: string; hsn: string; claim: boolean }
const blank = (key: number, like?: Row, hsn = ''): Row => ({ key, ledger: like?.ledger ?? '', shown: like?.shown ?? '', detail: '', quantity: '1', rate: '', tax: like?.tax ?? '', hsn: like?.hsn ?? hsn, claim: like?.claim ?? true })

function NewPaper({ kind }: { kind: BillKind }) {
  const id = useSearchParams()[0].get('party')
  const query = useApi<Party>(id ? `${WORDS[kind].parties}${id}/` : null)
  const books = useApi<Books>('/accounts/settings/')
  return <Loaded query={books}>{(b) => (id ? <Loaded query={query}>{(party) => <BillForm kind={kind} books={b} party={party} />}</Loaded> : <BillForm kind={kind} books={b} />)}</Loaded>
}
function EditPaper({ kind }: { kind: BillKind }) {
  const { id } = useParams()
  const books = useApi<Books>('/accounts/settings/')
  const query = useApi<Bill>(`${WORDS[kind].url}${id}/`)
  return <Loaded query={books}>{(set) => <Loaded query={query}>{(b) => <BillForm key={b.id} kind={kind} books={set} old={b} />}</Loaded>}</Loaded>
}
export const NewBill = () => <NewPaper kind="bill" />
export const NewInvoice = () => <NewPaper kind="invoice" />
export const EditBill = () => <EditPaper kind="bill" />
export const EditInvoice = () => <EditPaper kind="invoice" />

const stateOf = (p?: Party) => p?.gstin.slice(0, 2) || p?.state || ''

function BillForm({ kind, books, old, party }: { kind: BillKind; books: Books; old?: Bill; party?: Party }) {
  const w = WORDS[kind]
  const go = useNavigate()
  const [once] = useState(() => globalThis.crypto?.randomUUID?.())
  const [head, setHead] = useState({ party: old?.party ?? party?.id ?? '', number: old?.number ?? '', day: old?.day ?? todayBox(), due_on: old?.due_on ?? later(todayBox(), party?.terms ?? 0), note: old?.note ?? '' })
  const [theirs, setTheirs] = useState(old?.party_state ?? stateOf(party))
  const [gst, setGst] = useState({ place: old?.place ?? '', inclusive: old?.inclusive ?? false, reverse_charge: old?.reverse_charge ?? false })
  const [round, setRound] = useState({ on: !!Number(old?.round_off ?? 0), by: Number(old?.round_off ?? 0) ? old!.round_off : '' })
  const isOn = !!books.gst_from && head.day >= books.gst_from
  const { data: codes } = useApi<Page<TaxCode>>(books.gst_from ? '/accounts/tax-codes/?active=1&page_size=100' : null)
  // One that was ended since is still shown on the line that has it.
  const rates = [...(codes?.results ?? []), ...(old?.lines ?? []).filter((l) => l.tax && codes && !codes.results.some((c) => c.id === l.tax)).map((l) => ({ id: l.tax!, name: l.tax_name, rate: l.tax_rate }))].filter((c, n, all) => all.findIndex((x) => x.id === c.id) === n)
  const [terms, setTerms] = useState(party?.terms ?? 0)
  const [rows, setRows] = useState<Row[]>(() => old?.lines.map((l, key) => ({ key, ledger: l.ledger, shown: l.name, detail: l.detail, quantity: String(Number(l.quantity)), rate: l.rate, tax: l.tax ?? '', hsn: l.hsn, claim: l.claim })) ?? [blank(0, undefined, kind === 'invoice' ? books.sac : '')])
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const change = (key: number, what: Partial<Row>) => setRows((now) => now.map((r) => (r.key === key ? { ...r, ...what } : r)))
  // The next line is usually for the same thing.
  const add = () => setRows((now) => [...now, blank(Math.max(-1, ...now.map((r) => r.key)) + 1, now.at(-1))])
  const isSame = isSameState(kind, books.state, theirs, gst.place)
  const splits = rows.map((r) => splitOf(amountOf(r.quantity, r.rate), isOn ? (rates.find((c) => c.id === r.tax)?.rate ?? 0) : 0, isSame, isOn && gst.inclusive && !gst.reverse_charge))
  const sum = (key: keyof Split) => splits.reduce((n, s) => n + s[key], 0)
  const before = sum('taxable') + (isOn && gst.reverse_charge ? 0 : sum('cgst') + sum('sgst') + sum('igst'))
  const rounding = !round.on ? 0 : kind === 'invoice' ? roundingOf(before) : paise(round.by)
  const total = before + rounding
  const save = async () => {
    const used = rows.filter((r) => r.detail || r.rate)
    const wrong = !head.party ? `Choose the ${w.party.toLowerCase()}.` : !used.length ? 'Fill in at least one line.' : used.some((r) => !r.ledger || !r.detail.trim() || !amountOf(r.quantity, r.rate)) ? 'Each line needs an item, a ledger and a price.' : isOn && kind === 'invoice' && used.some((r) => !r.tax) ? 'Choose the GST of each line. It can be nil or exempt.' : ''
    setProblem(wrong)
    if (wrong) return
    setBusy(true)
    const { number, ...rest } = head
    const body = { ...rest, ...(kind === 'bill' && { number: number.trim() }), ...(isOn ? gst : { place: '', inclusive: false, reverse_charge: false }), round_off: (rounding / 100).toFixed(2), lines: used.map(({ ledger, detail, quantity, rate, tax, hsn, claim }) => ({ ledger, detail, quantity: quantity || '1', rate, ...(isOn ? { tax: tax || null, hsn: hsn.trim(), claim } : { tax: null }) })) }
    try {
      const now = old ? await api.patch<Bill>(`${w.url}${old.id}/`, body) : await api.post<Bill>(w.url, { ...body, once })
      await go(`${w.url}${now.id}`)
      await saved('Saved')
    } catch (error) {
      setProblem(error instanceof ApiError && error.code === 'validation_error' ? isOn ? 'Check the dates, prices and HSN codes. An HSN or SAC code has 4, 6 or 8 digits.' : 'Check the dates, quantities and prices.' : messageOf(error))
      setBusy(false)
    }
  }
  const label = (text: string, more?: string) => <span className="mb-1.5 block font-medium">{text}{more && <span className="font-normal text-ink-2"> {more}</span>}</span>
  return (
    <>
      <div>
        <Crumb to={old ? `${w.url}${old.id}` : w.url.slice(0, -1)}>{old ? (kind === 'bill' ? `Bill ${old.number}` : 'Invoice') : w.list}</Crumb>
        <PageHead title={old ? w.edit : w.title} note={w.note} />
      </div>
      <form className="card space-y-6 p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); void save() }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="party" className="mb-1.5 block font-medium">{w.party}</label>
            <Picker id="party" source={`${w.parties}?active=1`} option={(p: Party) => ({ value: p.id, label: p.name, note: p.phone })} value={head.party} shown={old?.party_name ?? party?.name} onChange={(id, row) => { const days = (row as Party | undefined)?.terms ?? 0; setTerms(days); setTheirs(stateOf(row)); setHead((h) => ({ ...h, party: id, due_on: later(h.day, days) })) }} />
          </div>
          {kind === 'bill' && <label className="block">{label('Number on the bill')}<input className="input" required maxLength={60} value={head.number} onChange={(e) => setHead({ ...head, number: e.target.value })} /></label>}
          <label className="block">{label('Date')}<input type="date" required className="input" max={todayBox()} value={head.day} onChange={(e) => setHead({ ...head, day: e.target.value, due_on: e.target.value ? later(e.target.value, terms) : head.due_on })} /></label>
          <label className="block">{label('Due')}<input type="date" required className="input" min={head.day} value={head.due_on} onChange={(e) => setHead({ ...head, due_on: e.target.value })} /></label>
          <label className="block sm:col-span-2">{label('Note', '(optional)')}<input className="input" maxLength={300} value={head.note} onChange={(e) => setHead({ ...head, note: e.target.value })} /></label>
        </div>
        {isOn && (
          <fieldset className="grid gap-4 rounded-xl bg-canvas/70 p-4 sm:grid-cols-2">
            <legend className="sr-only">GST</legend>
            <label className="block">{label('Place of supply')}
              <select className="input" value={gst.place} onChange={(e) => setGst({ ...gst, place: e.target.value })}>
                <option value="">{kind === 'bill' ? 'Where the academy is' : 'Where the customer is'}</option>
                {books.states.filter((s) => s.value !== '96').map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <span className="mt-1 block text-xs text-ink-2">{isSame ? 'Same state: CGST and SGST.' : 'Another state: IGST.'}</span>
            </label>
            <div className="space-y-2 self-center">
              <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-violet" checked={gst.inclusive && !gst.reverse_charge} disabled={gst.reverse_charge} onChange={(e) => setGst({ ...gst, inclusive: e.target.checked })} />The prices include GST</label>
              {kind === 'bill' && <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-violet" checked={gst.reverse_charge} onChange={(e) => setGst({ ...gst, reverse_charge: e.target.checked })} />Reverse charge: you pay the GST yourself</label>}
            </div>
          </fieldset>
        )}
        <fieldset className="space-y-3">
          <legend className="mb-2 font-medium">{w.on}</legend>
          <div aria-hidden className="hidden gap-3 text-xs text-ink-2 md:grid md:grid-cols-[2fr_1.5fr_5.5rem_8rem_8rem_auto]"><span>Item</span><span>{w.ledger} ledger</span><span className="text-right">Quantity</span><span className="text-right">Price</span><span className="text-right">Amount</span><span className="w-9" /></div>
          {rows.map((r, n) => (
            <div key={r.key} role="group" aria-label={`Line ${n + 1}`} className="grid grid-cols-2 items-start gap-3 max-md:rounded-xl max-md:border max-md:border-line max-md:p-3 md:grid-cols-[2fr_1.5fr_5.5rem_8rem_8rem_auto]">
              <label className="max-md:col-span-2"><span className="sr-only">Item of line {n + 1}</span><input className="input" maxLength={160} placeholder="Item" value={r.detail} onChange={(e) => change(r.key, { detail: e.target.value })} /></label>
              <div className="max-md:col-span-2"><label htmlFor={`for-${r.key}`} className="sr-only">Ledger of line {n + 1}</label><Picker id={`for-${r.key}`} source={LINE_LEDGERS} option={ledgerChoice} value={r.ledger} shown={r.shown} onChange={(ledger, row) => change(r.key, { ledger, shown: (row as { name: string } | undefined)?.name ?? '' })} /></div>
              <label><span className="mb-1 block text-xs text-ink-2 md:sr-only">Quantity</span><input type="number" min={0.01} step="0.01" className="input text-right tabular-nums" value={r.quantity} onChange={(e) => change(r.key, { quantity: e.target.value })} /></label>
              <label><span className="mb-1 block text-xs text-ink-2 md:sr-only">Price</span><input type="number" min={0.01} step="0.01" className="input text-right tabular-nums" value={r.rate} onChange={(e) => change(r.key, { rate: e.target.value })} /></label>
              <p className="self-center text-right font-medium tabular-nums max-md:text-left">{money(amountOf(r.quantity, r.rate) / 100)}</p>
              <button type="button" aria-label={`Remove line ${n + 1}`} className="btn-icon justify-self-end" disabled={rows.length < 2} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}><Icon name="close" /></button>
              {isOn && (
                <div className="col-span-full flex flex-wrap items-center gap-3 md:-mt-1 md:mb-2">
                  <label className="max-sm:flex-1"><span className="sr-only">GST of line {n + 1}</span>
                    <select className="input sm:w-auto" value={r.tax} onChange={(e) => change(r.key, { tax: e.target.value })}>
                      <option value="">{kind === 'invoice' ? 'Choose GST…' : 'No GST on it'}</option>
                      {rates.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </label>
                  <label className="max-sm:flex-1"><span className="sr-only">HSN or SAC code of line {n + 1}</span><input className="input sm:w-40" inputMode="numeric" maxLength={8} placeholder="HSN or SAC" value={r.hsn} onChange={(e) => change(r.key, { hsn: e.target.value })} /></label>
                  {kind === 'bill' && !!(splits[n].cgst + splits[n].sgst + splits[n].igst) && <label className="flex items-center gap-2" title="Not for food, club fees and what is for exempt courses"><input type="checkbox" className="size-4 accent-violet" checked={r.claim} onChange={(e) => change(r.key, { claim: e.target.checked })} />Claim its GST back</label>}
                </div>
              )}
            </div>
          ))}
          <button type="button" className="btn-plain" onClick={add}><Icon name="plus" /> Add a line</button>
        </fieldset>
        <div className="flex flex-wrap items-start justify-between gap-4 border-t border-line pt-4">
          <div>
            <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-violet" checked={round.on} onChange={(e) => setRound({ ...round, on: e.target.checked })} />{kind === 'invoice' ? 'Round the total to whole rupees' : 'The bill is rounded'}</label>
            {kind === 'bill' && round.on && <label className="mt-2 block"><span className="mb-1 block text-xs text-ink-2">Rounding on the bill, such as -0.40</span><input type="number" min={-9.99} max={9.99} step="0.01" className="input w-32 text-right tabular-nums" value={round.by} onChange={(e) => setRound({ ...round, by: e.target.value })} /></label>}
          </div>
          <dl aria-live="polite" className="ml-auto grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-right tabular-nums">
            {isOn && <><dt className="text-ink-2">Before GST</dt><dd>{money(sum('taxable') / 100)}</dd>{HEADS.filter((h) => sum(h.key)).map((h) => <Fragment key={h.key}><dt className="text-ink-2">{h.label}{gst.reverse_charge && ', paid by you'}</dt><dd>{money(sum(h.key) / 100)}</dd></Fragment>)}</>}
            {!!rounding && <><dt className="text-ink-2">Rounding</dt><dd>{money(rounding / 100)}</dd></>}
            <dt className="text-lg text-ink-2">Total</dt><dd className="text-lg font-semibold">{money(total / 100)}</dd>
          </dl>
        </div>
        {problem && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-bad">{problem}</p>}
        <div className="flex justify-end"><button type="submit" className="btn-main max-sm:flex-1" disabled={busy}>{busy ? 'Please wait…' : 'Save'}</button></div>
      </form>
    </>
  )
}
