import { useState } from 'react'
import { Link, useParams } from 'react-router'
import type { Column } from '../../components/DataList'
import { DataList } from '../../components/DataList'
import { act } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { day, monthName, todayBox } from '../hr/options'
import type { Ask } from '../hr/parts'
import { Files, PayoutActions, PayoutNote, Steps, useAsk, WHY } from '../hr/parts'
import { HEADS, ledgerChoice, MONEY_LEDGERS, percent, TONE } from './parts'
import { receivedColumns } from './ReceivedPage'
import type { Bill, BillKind, BillRow, Received } from './types'

const WORDS = {
  bill: { url: '/accounts/bills/', title: 'Bills', note: 'What vendors ask you to pay. A bill is approved first, and then paid, in parts if you like.', party: 'Vendor', add: 'Enter a bill', manage: 'bill.manage' },
  invoice: { url: '/accounts/invoices/', title: 'Invoices', note: 'What you ask customers to pay. An invoice gets its number when you issue it.', party: 'Customer', add: 'New invoice', manage: 'invoice.manage' },
}
const isLate = (b: BillRow) => b.status === 'posted' && Number(b.left) > 0 && b.due_on < todayBox()

function Status({ of: b }: { of: BillRow }) {
  const tone = b.status === 'posted' ? (Number(b.left) ? 'open' : 'paid') : (TONE[b.status] ?? b.status)
  return <Badge value={isLate(b) ? 'overdue' : tone}>{b.status_label}{isLate(b) ? ', overdue' : ''}</Badge>
}

export const billColumns = (kind: BillKind, ofParty?: boolean): Column<BillRow>[] => [
  { head: kind === 'bill' ? 'Bill' : 'Invoice', cell: (b) => <><Link to={`${WORDS[kind].url}${b.id}`} className="link">{b.number || 'Draft'}</Link><p className="text-xs text-ink-2">{b.note}</p></> },
  ...(ofParty ? [] : [{ head: WORDS[kind].party, cell: (b: BillRow) => b.party_name }]),
  { head: 'Date', sort: 'day', cell: (b) => day(b.day) },
  { head: 'Due', sort: 'due', cell: (b) => day(b.due_on) },
  { head: 'Total', sort: 'total', right: true, cell: (b) => money(b.total) },
  { head: kind === 'bill' ? 'Left to pay' : 'Left to receive', right: true, cell: (b) => <span className="font-medium">{b.status === 'posted' ? money(b.left) : '–'}</span> },
  { head: 'Status', cell: (b) => <><Status of={b} />{b.status === 'waiting' && b.approval && <p className="mt-1 text-xs text-ink-2">With {b.approval.waiting_for}</p>}<PayoutNote of={b.payout} /></> },
]

function Papers({ kind }: { kind: BillKind }) {
  const w = WORDS[kind]
  return (
    <>
      <PageHead title={w.title} note={w.note}>
        {useCan()(w.manage) && <Link to={`${w.url}new`} className="btn-main">{w.add}</Link>}
      </PageHead>
      <DataList<BillRow>
        url={w.url}
        search={`Search number, note or ${w.party.toLowerCase()}`}
        kpis={[
          { show: 'draft', label: kind === 'bill' ? 'Not sent' : 'Not issued', icon: 'pencil' },
          ...(kind === 'bill' ? [{ show: 'waiting', label: 'Waiting for approval', icon: 'clock' as const, tone: 'warn' as const }] : []),
          { show: 'open', label: kind === 'bill' ? 'To pay' : 'To receive', icon: 'wallet', tone: 'warn' },
          { show: 'overdue', label: 'Overdue', icon: 'alert', tone: 'bad' },
          { show: 'paid', label: 'Paid', icon: 'check', tone: 'ok' },
        ]}
        columns={billColumns(kind)}
        empty={`No ${w.title.toLowerCase()} yet.`}
      />
    </>
  )
}
export const BillsPage = () => <Papers kind="bill" />
export const InvoicesPage = () => <Papers kind="invoice" />

const taxOf = (b: Bill) => HEADS.reduce((n, h) => n + Math.round(Number(b[h.key]) * 100), 0) / 100
/** One who is registered gives a tax invoice, or a bill of supply when nothing on it is taxed. */
const titleOf = (b: Bill) => (!b.parties.is_registered ? 'Invoice' : taxOf(b) ? 'Tax invoice' : 'Bill of supply')

function Paper({ kind }: { kind: BillKind }) {
  const w = WORDS[kind]
  const { id } = useParams()
  const [ask, asked] = useAsk()
  return (
    <Loaded query={useApi<Bill>(`${w.url}${id}/`)}>
      {(b) => (
        <>
          <div>
            <Crumb to={w.url.slice(0, -1)}>{w.title}</Crumb>
            <PageHead title={<span className="flex flex-wrap items-center gap-4">{kind === 'bill' ? `Bill ${b.number}` : b.number || 'Draft invoice'} <Status of={b} /></span>} note={`${b.party_name}, ${day(b.day)}`}>
              <Buttons of={b} ask={ask} />
            </PageHead>
            {b.status === 'returned' && <p className="mb-4 rounded-xl bg-bad-bg px-4 py-3">Sent back: {b.decision_note} Change it and send it again.</p>}
            {b.status === 'cancelled' && <p className="mb-4 rounded-xl bg-neutral-bg px-4 py-3">Cancelled: {b.decision_note}</p>}
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
            <div className="space-y-6">
              <article className="paper card space-y-6 p-5 sm:p-6">
                {kind === 'invoice' ? (
                  <header className="flex flex-wrap justify-between gap-4">
                    <div><p className="font-display text-xl font-semibold">{b.parties.sender.name}</p><p className="whitespace-pre-line text-ink-2">{b.parties.sender.address}</p>{b.parties.sender.gstin && <p className="text-ink-2">GSTIN {b.parties.sender.gstin}</p>}</div>
                    <div className="sm:text-right"><h2 className="text-xl">{titleOf(b)}</h2><p className="font-medium">{b.number || 'Not issued yet'}</p></div>
                  </header>
                ) : <h2 className="text-lg">Bill {b.number}</h2>}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><p className="text-xs text-ink-2">{kind === 'bill' ? 'From' : 'To'}</p><p className="font-medium">{b.parties.to.name}</p><p className="whitespace-pre-line text-ink-2">{b.parties.to.address}</p>{b.parties.to.gstin && <p className="text-ink-2">GSTIN {b.parties.to.gstin}</p>}</div>
                  <Details items={[['Date', day(b.day)], ['Due', day(b.due_on)], ...(b.parties.is_registered ? [['Place of supply', `${b.parties.place_name} (${b.parties.place})`], ['Tax on reverse charge', b.reverse_charge ? 'Yes' : 'No']] as [string, string][] : [])]} />
                </div>
                <Lines of={b} />
                {b.reverse_charge && <p className="text-ink-2">You pay the GST of {money(taxOf(b))} to the government yourself, and not to the vendor.</p>}
                {b.note && <p className="text-ink-2">{b.note}</p>}
                {kind === 'invoice' && b.parties.is_registered && <footer className="pt-10 text-right"><p>For {b.parties.sender.name}</p><p className="mt-12 text-ink-2">Authorised signatory</p></footer>}
              </article>
              {kind === 'invoice' && Number(b.paid) > 0 && (
                <section className="space-y-4">
                  <h2 className="text-lg">Payments received</h2>
                  <DataList<Received> url="/accounts/received/" fixed={{ invoice: b.id }} columns={receivedColumns(ask, true)} empty="Nothing was received yet." />
                </section>
              )}
            </div>
            <div className="space-y-6">
              {b.payout && b.payout.status !== 'cancelled' && (
                <Panel title={b.payout.status === 'paid' ? 'Last payment' : 'Payment'} icon="wallet">
                  <div className="space-y-2 p-5">
                    <p className="font-medium tabular-nums">{money(b.payout.amount)}</p>
                    {b.payout.status === 'paid' ? <p className="text-ink-2">Paid {day(b.payout.paid_on)}</p> : <PayoutNote of={b.payout} />}
                    <p className="flex flex-wrap gap-4"><Link to={`/accounts/payments/${b.payout.id}`} className="link">Open the payment</Link><PayoutActions of={b.payout} name={b.party_name} ask={ask} /></p>
                  </div>
                </Panel>
              )}
              {b.credit && <Credit of={b} />}
              <Attached of={b} />
              {b.approval && <Panel title="Approval" icon="check"><div className="px-5 pt-2 pb-5"><Steps of={b.approval} /></div></Panel>}
              {b.entry && <Posted entry={b.entry} />}
            </div>
          </div>
          {asked}
        </>
      )}
    </Loaded>
  )
}
export const BillPage = () => <Paper kind="bill" />
export const InvoicePage = () => <Paper kind="invoice" />

const Posted = ({ entry }: { entry: string }) => (useCan()('books.view') ? <Panel title="In the books" icon="book"><p className="p-5"><Link to={`/accounts/entries/${entry}`} className="link">Open the journal entry</Link></p></Panel> : null)

/** The GST of a vendor's bill that is claimed back, and when. */
function Credit({ of: b }: { of: Bill }) {
  const c = b.credit!
  const change = useCan()('gst.manage') && !b.reverse_charge
  const url = `/accounts/bills/${b.id}/credit/`
  return (
    <Panel title="GST to claim back" icon="shield">
      <div className="space-y-2 p-5">
        <p className="font-medium tabular-nums">{money(c.amount)}</p>
        <p className="text-ink-2">{c.held ? 'On hold. It counts in no return until you release it.' : `Counts in the return of ${monthName(c.month!)}.`}</p>
        {change && (c.held
          ? <button type="button" className="link" onClick={() => act(() => api.post(url, { held: false }), 'Counted again')}>It is in GSTR-2B now</button>
          : <><button type="button" className="link" onClick={() => act(() => api.post(url, { held: true }), 'Put on hold')}>Put it on hold</button><p className="text-xs text-ink-2">For a bill that your GSTR-2B does not show yet.</p></>)}
      </div>
    </Panel>
  )
}

function Lines({ of: b }: { of: Bill }) {
  const isTaxed = b.parties.is_registered || b.tax_lines.length > 0
  const taxes = b.tax_lines.flatMap((t) => HEADS.filter((h) => Number(t[h.key])).map((h): [string, string] => [`${h.label} ${percent(h.key === 'igst' ? t.rate : Number(t.rate) / 2)}${b.reverse_charge ? ', paid by you' : ''}`, t[h.key]]))
  const columns = isTaxed ? 6 : 4
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="text-xs text-ink-2"><tr><th scope="col" className="py-2 pr-4 font-medium">Item</th><th scope="col" className="py-2 pr-4 text-right font-medium">Quantity</th><th scope="col" className="py-2 pr-4 text-right font-medium">Price</th>{isTaxed && <><th scope="col" className="py-2 pr-4 text-right font-medium">Before GST</th><th scope="col" className="py-2 pr-4 text-right font-medium">GST</th></>}<th scope="col" className="py-2 text-right font-medium">Amount</th></tr></thead>
        <tbody className="divide-y divide-line border-y border-line tabular-nums">
          {b.lines.map((l, n) => <tr key={n}><td className="py-2.5 pr-4">{l.detail}{l.hsn && <span className="block text-xs text-ink-2">HSN/SAC {l.hsn}</span>}<span className="block text-xs text-ink-2 print:hidden">{l.name}</span></td><td className="py-2.5 pr-4 text-right">{Number(l.quantity)}</td><td className="py-2.5 pr-4 text-right whitespace-nowrap">{money(l.rate)}</td>{isTaxed && <><td className="py-2.5 pr-4 text-right whitespace-nowrap">{money(l.taxable)}</td><td className="py-2.5 pr-4 text-right whitespace-nowrap">{Number(l.tax_rate) ? percent(l.tax_rate) : l.tax_name || '–'}</td></>}<td className="py-2.5 text-right whitespace-nowrap">{money(isTaxed && !b.reverse_charge ? HEADS.reduce((n, h) => n + Math.round(Number(l[h.key]) * 100), Math.round(Number(l.taxable) * 100)) / 100 : l.amount)}</td></tr>)}
        </tbody>
        <tfoot className="tabular-nums">
          {[...(isTaxed ? [['Before GST', b.taxable], ...taxes] : []), ...(Number(b.round_off) ? [['Rounding', b.round_off]] : []), ['Total', b.total], ...(b.status === 'posted' ? [[b.kind === 'bill' ? 'Paid' : 'Received', b.paid], [b.kind === 'bill' ? 'Left to pay' : 'Left to receive', b.left]] : [])].map(([name, value]) => <tr key={name}><th scope="row" colSpan={columns - 1} className="py-1.5 pr-4 text-right font-medium">{name}</th><td className="py-1.5 text-right font-medium whitespace-nowrap">{money(value)}</td></tr>)}
        </tfoot>
      </table>
    </div>
  )
}

const isOpen = (b: Bill) => b.status === 'draft' || b.status === 'returned'

function Buttons({ of: b, ask }: { of: Bill; ask: (a: Ask) => void }) {
  const can = useCan()
  const url = `${WORDS[b.kind].url}${b.id}`
  const manage = can(WORDS[b.kind].manage)
  const trail = b.approval
  const decides = b.status === 'waiting' && trail && (trail.can_act || (trail.is_own && can('voucher.approve')))
  const about = <p>{b.party_name}, {money(b.total)}.</p>
  const owed = b.status === 'posted' && Number(b.left) > 0
  const isAsked = b.payout?.status === 'waiting' || b.payout?.status === 'approved'
  const canCancel = manage && (isOpen(b) || b.status === 'waiting' || (b.status === 'posted' && !Number(b.paid) && !isAsked && can('voucher.approve')))
  return (
    <>
      <button type="button" className="btn-plain" onClick={() => window.print()}>Print</button>
      {canCancel && <button type="button" className="btn-plain" onClick={() => ask({ title: b.kind === 'bill' ? 'Cancel this bill?' : 'Cancel this invoice?', submit: 'Yes, cancel it', danger: true, url: `${url}/cancel/`, done: 'Cancelled', about: <>{about}{b.status === 'posted' && <p className="mt-2 text-ink-2">An entry the other way round is posted today. Both stay in the books.</p>}</>, fields: [{ ...WHY, help: 'It stays in the list with this reason.' }] })}>Cancel</button>}
      {manage && isOpen(b) && <Link to={`${url}/edit`} className="btn-plain">Change</Link>}
      {manage && isOpen(b) && (b.kind === 'bill'
        ? <button type="button" className="btn-main" onClick={() => act(() => api.post(`${url}/submit/`), 'Sent for approval')}>Send for approval</button>
        : <button type="button" className="btn-main" onClick={() => ask({ title: 'Issue this invoice?', submit: 'Issue', url: `${url}/issue/`, done: 'Invoice issued', about: <>{about}<p className="mt-2 text-ink-2">It gets its number and goes into the books. After that it can only be cancelled.</p></> })}>Issue</button>)}
      {decides && (
        <>
          <button type="button" className="btn-plain" onClick={() => ask({ title: 'Send it back?', submit: 'Send back', danger: true, url: `/my-hr/approvals/${trail.id}/decline/`, done: 'Bill sent back', about, fields: [WHY] })}>Send back</button>
          <button type="button" className="btn-main" onClick={() => ask({ title: 'Approve this bill?', submit: 'Approve', url: `/my-hr/approvals/${trail.id}/approve/`, done: 'Bill approved', about, fields: [{ name: 'note', label: 'Note' }] })}>Approve</button>
        </>
      )}
      {b.kind === 'bill' && manage && owed && !isAsked && (
        <button type="button" className="btn-main" onClick={() => ask({ title: 'Ask for the payment', submit: 'Send for approval', url: `${url}/pay/`, done: 'Payment sent for approval', values: { amount: b.left }, about: <p>{b.party_name}: {money(b.left)} is left to pay.</p>, fields: [{ name: 'amount', label: 'Amount', type: 'number', step: '0.01', min: 0.01, required: true, help: 'Type less to pay a part now.' }] })}>Pay</button>
      )}
      {b.kind === 'invoice' && owed && can('receipt.manage') && (
        <button
          type="button" className="btn-main"
          onClick={() => {
            const once = globalThis.crypto?.randomUUID?.()
            ask({
              title: 'Record a payment received', submit: 'Save', url: `${url}/receive/`, done: 'Payment recorded', values: { amount: b.left, received_on: todayBox() },
              about: <p>{b.party_name}: {money(b.left)} is left to receive.</p>, body: (d) => ({ ...d, once }),
              fields: [
                { name: 'amount', label: 'Amount', type: 'number', step: '0.01', min: 0.01, required: true },
                { name: 'received_on', label: 'Received on', type: 'date', required: true },
                { name: 'ledger', label: 'Came into', type: 'picker', required: true, source: MONEY_LEDGERS, option: ledgerChoice },
                { name: 'reference', label: 'Reference', help: 'Such as the UTR or cheque number.' },
              ],
            })
          }}
        >
          Receive payment
        </button>
      )}
    </>
  )
}

function Attached({ of: b }: { of: Bill }) {
  const [busy, setBusy] = useState(false)
  const url = `${WORDS[b.kind].url}${b.id}/files/`
  const manage = useCan()(WORDS[b.kind].manage)
  const add = async (file: File) => {
    setBusy(true)
    const body = new FormData()
    body.append('file', file)
    await act(() => api.post(url, body), 'File added')
    setBusy(false)
  }
  return (
    <Panel title={b.kind === 'bill' ? 'The bill itself' : 'Files'} icon="file">
      <div className="space-y-4 p-5">
        {manage && isOpen(b) && b.files.length > 0 ? (
          <ul className="space-y-2">{b.files.map((f) => <li key={f.id} className="flex justify-between gap-3"><a href={f.link} target="_blank" rel="noreferrer" className="link min-w-0 break-all">{f.file_name}</a><button type="button" className="font-medium text-bad hover:underline" onClick={() => act(() => api.delete(`${url}${f.id}/`), 'File removed')}>Remove<span className="sr-only"> {f.file_name}</span></button></li>)}</ul>
        ) : <Files rows={b.files} none="No file attached." />}
        {manage && b.status !== 'cancelled' && <label className="btn-plain w-full cursor-pointer focus-within:ring-2 focus-within:ring-violet">{busy ? 'Uploading…' : 'Add a file'}<input type="file" className="sr-only" disabled={busy} accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" onChange={(e) => { const [file] = e.target.files ?? []; e.target.value = ''; if (file) void add(file) }} /></label>}
      </div>
    </Panel>
  )
}
