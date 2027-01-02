import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { Column } from '../../components/DataList'
import { DataList } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { money, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Page } from '../../lib/types'
import { day, todayBox } from '../hr/options'
import type { Ask } from '../hr/parts'
import { Press, useAsk, WHY } from '../hr/parts'
import { Tabs } from '../people/report'
import { MoneyMoved } from './MadePage'
import { ledgerChoice, MONEY_LEDGERS } from './parts'
import type { Books, Fee, Ledger, Received, TaxCode } from './types'

/** With `ask`, those who may can undo one. */
export const receivedColumns = (ask?: (a: Ask) => void, ofInvoice?: boolean): Column<Received>[] => [
  { head: 'Receipt', cell: (r) => <>{r.entry ? <Link to={`/accounts/entries/${r.entry}`} className="link">{r.number}</Link> : r.number}<p className="text-xs text-ink-2">{r.reference}</p></> },
  ...(ofInvoice ? [] : [{ head: 'From', cell: (r: Received) => <><p className="font-medium">{r.party_name}</p><Link to={`/accounts/invoices/${r.invoice}`} className="link text-xs">{r.invoice_number}</Link></> }]),
  { head: 'Received', sort: 'day', cell: (r) => <><p>{day(r.received_on)}</p><p className="text-xs text-ink-2">{r.into}</p></> },
  { head: 'Amount', sort: 'amount', right: true, cell: (r) => <span className={r.undone_note ? 'text-ink-2 line-through' : 'font-medium'}>{money(r.amount)}</span> },
  { head: 'Status', cell: (r) => (r.undone_note ? <><Badge value="ended">Undone</Badge><p className="mt-1 text-xs text-ink-2">{r.undone_note}</p></> : <Badge value="paid">Received</Badge>) },
  ...(ask ? [{ head: 'Actions', right: true, cell: (r: Received) => <Undo of={r} ask={ask} /> }] : []),
]
function Undo({ of: r, ask }: { of: Received; ask: (a: Ask) => void }) {
  if (!useCan()('voucher.approve') || r.undone_note) return null
  return <Press bad about={r.number} onClick={() => ask({ title: 'Undo this payment?', submit: 'Undo', danger: true, url: `/accounts/received/${r.id}/undo/`, done: 'Payment undone', about: <p>{r.party_name}: {money(r.amount)}. The invoice is open again, and both entries stay in the books.</p>, fields: [{ ...WHY, help: 'Such as a cheque that bounced.' }] })}>Undo</Press>
}

export default function ReceivedPage() {
  const can = useCan()
  const [params] = useSearchParams()
  const tabs = [
    { key: '', label: 'For invoices' },
    ...(can('books.view') || can('receipt.manage') ? [{ key: 'fees', label: 'Student fees' }] : []),
    ...(can('books.view') ? [{ key: 'all', label: 'All money in' }] : []),
  ]
  const now = tabs.find((t) => t.key === params.get('tab'))?.key ?? ''
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="Payments received" note="Money that came in. To record one, open its invoice and press Receive payment.">
        {can('invoice.manage') || can('books.view') ? <Link to="/accounts/invoices?show=open" className="btn-main">Invoices to receive</Link> : null}
        {can('voucher.create') && <Link to="/accounts/vouchers/new?type=receipt" className="btn-plain">Other receipt</Link>}
      </PageHead>
      <Tabs name="Payments received" tabs={tabs} now={now} />
      {now === '' && <DataList<Received> key="invoices" url="/accounts/received/" search="Search customer, invoice or reference" columns={receivedColumns(ask)} empty="Nothing was received for an invoice yet." />}
      {now === 'fees' && <Fees />}
      {now === 'all' && <MoneyMoved type="receipt" />}
      {asked}
    </>
  )
}

/** What students paid for courses. Nothing is added to the books until someone asks for it. */
function Fees() {
  const [adding, setAdding] = useState(false)
  const may = useCan()
  const can = may('receipt.manage')
  const [ask, asked] = useAsk()
  return (
    <>
      <p className="mb-4 max-w-3xl text-ink-2">These are the course fees that students paid. They are added to the books only when you press the button. Those from before your books began belong in the opening balances.</p>
      <DataList<Fee>
        key="fees"
        url="/accounts/fees/"
       
        search="Search student, course or reference"
        action={can && <button type="button" className="btn-main" onClick={() => setAdding(true)}>Add fees to the books</button>}
        kpis={[
          { show: 'missing', label: 'Not in the books', icon: 'clock', tone: 'warn' },
          { show: 'posted', label: 'In the books', icon: 'check', tone: 'ok' },
          { show: 'before', label: 'Before the books began', icon: 'calendar' },
        ]}
        columns={[
          { head: 'Student', cell: (f) => <><p className="font-medium">{f.student}</p><p className="text-xs text-ink-2">{f.course}</p></> },
          { head: 'Paid', sort: 'paid', cell: (f) => <><p>{when(f.paid_at)}</p><p className="text-xs text-ink-2">{[f.method_label, f.reference].filter(Boolean).join(' · ')}</p></> },
          { head: 'Amount', sort: 'amount', right: true, cell: (f) => <span className="font-medium">{money(f.amount)}</span> },
          { head: 'Books', cell: (f) => <Badge value={f.in_books ? 'paid' : f.is_before ? 'ended' : 'pending'}>{f.in_books ? 'In the books' : f.is_before ? 'Before they began' : 'Not yet'}</Badge> },
          ...(may('voucher.approve') ? [{ head: 'Actions', right: true, cell: (f: Fee) => f.in_books && <Press bad about={`fee of ${f.student}`} onClick={() => ask({ title: 'Take this fee out of the books?', submit: 'Take it out', danger: true, url: `/accounts/fees/${f.id}/undo/`, done: 'Fee taken out', about: <p>{f.student}: {money(f.amount)}. What the student paid stays as it is, and you can add it again, such as with the right GST.</p>, fields: [{ name: 'note', label: 'Reason', required: true }] })}>Undo</Press> }] : []),
        ]}
        empty="No student has paid yet."
      />
      {asked}
      {adding && <AddFees onClose={() => setAdding(false)} />}
    </>
  )
}

type Posted = { posted: number; amount: string; left: number; shut: number }
function AddFees({ onClose }: { onClose: () => void }) {
  const { data: places } = useApi<Page<Ledger>>(`${MONEY_LEDGERS}&page_size=100`)
  const { data: tuition } = useApi<Page<Ledger>>('/accounts/ledgers/?active=1&kind=income&page_size=1')
  const { data: books } = useApi<Books>('/accounts/settings/')
  const { data: codes } = useApi<Page<TaxCode>>(books?.gst_from ? '/accounts/tax-codes/?active=1&page_size=100' : null)
  if (!places || !tuition || !books || (books.gst_from && !codes)) return null
  const bank = places.results.find((l) => l.money === 'bank')
  const cash = places.results.find((l) => l.money === 'cash')
  const [income] = tuition.results
  return (
    <FormModal<{ until: string; bank: string; cash: string; income: string; tax?: string }>
      title="Add fees to the books"
      submit="Add them"
      onClose={onClose}
      values={{ until: todayBox(), bank: bank?.id, cash: cash?.id, income: income?.id }}
      fields={[
        { name: 'until', label: 'Fees paid until', type: 'date', required: true },
        { name: 'bank', label: 'Online, UPI, card and bank payments came into', type: 'picker', required: true, source: `${MONEY_LEDGERS}&type=bank`, option: ledgerChoice, shown: bank?.name },
        { name: 'cash', label: 'Cash payments came into', type: 'picker', required: true, source: `${MONEY_LEDGERS}&type=cash`, option: ledgerChoice, shown: cash?.name },
        { name: 'income', label: 'Income ledger', type: 'picker', required: true, source: '/accounts/ledgers/?active=1&kind=income', option: ledgerChoice, shown: income?.name },
        ...(codes ? [{ name: 'tax', label: 'GST of these fees', type: 'select' as const, required: true, options: codes.results.map((c) => ({ value: c.id, label: c.name })), help: `It is taken as part of what was paid. It counts from ${day(books.gst_from)}. Ask your accountant which one applies to your courses.` }] : []),
      ]}
      onSubmit={async (d) => {
        const r = await api.post<Posted>('/accounts/fees/post/', d)
        onClose()
        await saved([`${r.posted} added, ${money(r.amount)}.`, r.left && `${r.left} are left: press it again.`, r.shut && `${r.shut} are in locked days.`].filter(Boolean).join(' '))
      }}
    >
      <p>Each payment gets its own entry, on the day it was paid. One that is there already is not added again.</p>
    </FormModal>
  )
}
