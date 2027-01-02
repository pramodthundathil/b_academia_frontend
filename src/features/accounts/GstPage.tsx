import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { Badge, Details, Loaded, PageHead, Panel } from '../../components/ui'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { day, monthName, todayBox } from '../hr/options'
import { useAsk } from '../hr/parts'
import { FileButton, HEADS, percent, PrintButton, some, spanText } from './parts'
import type { GstOverview, GstPeriod, GstReturn, GstSales, Head, TaxRow } from './types'

const TABS = [{ key: '', label: 'Return' }, { key: 'sales', label: 'Sales' }, { key: 'purchases', label: 'Purchases' }, { key: 'past', label: 'Past returns' }]
const nextDay = (value: string, days: number) => {
  const d = new Date(`${value}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
const periodName = (g: { first: string; last: string }) => (g.first.slice(0, 7) === g.last.slice(0, 7) ? monthName(g.first) : `${monthName(g.first)} to ${monthName(g.last)}`)

/** One month or quarter of GST: what it comes to, and the tables for the returns. */
export default function GstPage() {
  const [params] = useSearchParams()
  const on = params.get('on') ?? ''
  const tab = TABS.find((t) => t.key === params.get('tab'))?.key ?? ''
  const to = (changes: Record<string, string>) => {
    const next = new URLSearchParams({ ...(on && { on }), ...(tab && { tab }), ...changes })
    for (const [key, value] of [...next]) if (!value) next.delete(key)
    return `?${next}`
  }
  const query = useApi<GstOverview>(`/accounts/gst/${on ? `?on=${on}` : ''}`)
  return (
    <>
      <PageHead title="GST" note="Worked out from your posted invoices, bills and fees. You file it yourself on the GST website; nothing is sent from here." />
      <Loaded query={query}>
        {(g) => (!g.is_on ? <NotOn /> : (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <nav aria-label="GST" className="pills w-fit">{TABS.map((t) => <Link key={t.key} to={to({ tab: t.key })} aria-current={t.key === tab ? 'page' : undefined} className="pill">{t.label}</Link>)}</nav>
              {tab !== 'past' && (
                <nav aria-label="Period" className="flex flex-wrap items-center gap-3">
                  <Link to={to({ on: nextDay(g.first, -1) })} className="btn-plain">Earlier</Link>
                  <span className="font-medium">{periodName(g)}</span>
                  {g.last < todayBox() && <Link to={to({ on: nextDay(g.last, 1) })} className="btn-plain">Later</Link>}
                </nav>
              )}
            </div>
            {tab === '' && <Return of={g} />}
            {tab === 'sales' && <Sales key={g.first} of={g} />}
            {tab === 'purchases' && <Purchases key={g.first} of={g} />}
            {tab === 'past' && <Past />}
          </>
        ))}
      </Loaded>
    </>
  )
}

function NotOn() {
  return (
    <section className="card max-w-2xl space-y-3 p-6">
      <h2 className="text-lg">GST is not switched on</h2>
      <p className="text-ink-2">If the academy is registered for GST, say from which day. Invoices, bills and fees from that day can then carry GST. If it is not registered, you do not need this page.</p>
      {useCan()('books.manage') ? <p><Link to="/accounts/settings?tab=gst" className="btn-main">Switch on GST</Link></p> : <p>Ask whoever manages the books to switch it on.</p>}
    </section>
  )
}

const WHAT: Record<Head, string> = { igst: 'IGST', cgst: 'CGST', sgst: 'SGST' }

function Return({ of: g }: { of: GstPeriod }) {
  const can = useCan()
  const [ask, asked] = useAsk()
  const manage = can('gst.manage')
  const f = g.figures
  const done = g.return
  const crossed = f.used.filter((u) => u.from !== u.to)
  const owed = Number(g.payable.left)
  const heads = (of: Record<Head, string>) => HEADS.map((h) => of[h.key])
  const rows: { name: string; values: string[]; isSum?: boolean }[] = [
    { name: 'GST on your sales', values: heads(f.sales), isSum: true },
    { name: 'Credit left from before', values: heads(f.before) },
    { name: 'Credit from vendors’ bills', values: heads(f.bought) },
    { name: 'Credit from reverse charge', values: HEADS.map((h) => String(Number(f.bought_reverse[h.key]) + Number(f.bought_import[h.key]))) },
    { name: 'Credit used', values: HEADS.map((h) => String(-Number(f.spent[h.key]))) },
    { name: 'To pay after credit', values: heads(f.cash), isSum: true },
    { name: 'Credit left for the next return', values: heads(f.left) },
  ]
  const status = done ? (done.filed_on ? ['paid', 'Filed'] : ['pending', 'Settled, not filed']) : g.is_over ? ['overdue', 'Not settled yet'] : ['open', 'Still going on']
  const values: [string, Record<'taxable' | Head, string>][] = [['Taxed sales', f.sales], ['Nil rated and exempt sales', f.exempt], ['Sales outside GST', f.outside], ['Purchases on reverse charge', f.reverse], ['Purchases with credit', f.bought], ['Purchases without credit', f.not_claimed], ['Purchases without GST', f.bought_exempt]]
  return (
    <div className="space-y-6">
      {g.posted_without > 0 && <p className="rounded-xl bg-warn-bg px-4 py-3">{g.posted_without} {g.posted_without === 1 ? 'fee or invoice is' : 'fees or invoices are'} in the books since you registered, but without any GST, so this return does not count them. <Link to="/accounts/received?tab=fees&show=posted" className="link">Undo the fees</Link> and add them again with the right GST.</p>}
      <div className="grid items-start gap-6 *:min-w-0 xl:grid-cols-[2fr_1fr]">
        <Panel title={periodName(g)} icon="shield" action={<Badge value={status[0]}>{status[1]}</Badge>}>
          <div className="overflow-x-auto p-5">
            <table className="w-full text-left max-sm:text-xs">
              <thead className="text-xs text-ink-2"><tr><th scope="col" className="py-2 pr-4 font-medium"><span className="sr-only">What</span></th>{HEADS.map((h) => <th key={h.key} scope="col" className="py-2 pl-4 text-right font-medium">{h.label}</th>)}</tr></thead>
              <tbody className="divide-y divide-line border-y border-line tabular-nums">
                {rows.map((r) => <tr key={r.name} className={r.isSum ? 'bg-canvas/70 font-medium' : ''}><th scope="row" className={`py-2.5 pr-4 text-left ${r.isSum ? 'font-medium' : 'font-normal'}`}>{r.name}</th>{r.values.map((v, n) => <td key={n} className="py-2.5 pl-2 text-right whitespace-nowrap sm:pl-4">{some(v)}</td>)}</tr>)}
              </tbody>
            </table>
            {crossed.length > 0 && <p className="mt-3 text-xs text-ink-2">{crossed.map((u) => `${WHAT[u.from]} credit paid ${money(u.amount)} of the ${WHAT[u.to]}`).join('. ')}.</p>}
            {!!Number(f.reverse_cash) && <p className="mt-4 flex justify-between gap-4"><span>Reverse charge, always paid in money</span><span className="tabular-nums">{money(f.reverse_cash)}</span></p>}
            <p className="mt-4 flex justify-between gap-4 text-lg font-semibold"><span>To pay to the government</span><span className="tabular-nums">{money(f.to_pay)}</span></p>
          </div>
        </Panel>
        <div className="space-y-6">
          <Panel title="What to do" icon="check">
            <div className="space-y-4 p-5">
              <Details items={[['GSTR-1 due', day(g.due.gstr1)], ['GSTR-3B due', day(g.due.gstr3b)], ...(done?.filed_on ? [['Filed', `${day(done.filed_on)}${done.reference ? `, ${done.reference}` : ''}`] as [string, string]] : [])]} />
              {!g.is_over && <p className="text-ink-2">You can settle it once {periodName(g)} is over.</p>}
              {g.is_over && !done && !g.can_settle && <p className="text-ink-2">Settle {monthName(g.next_open)} first. <Link to={`?on=${g.next_open}`} className="link">Open it</Link></p>}
              {manage && g.can_settle && <button type="button" className="btn-main w-full" onClick={() => ask({ title: `Settle ${periodName(g)}?`, submit: 'Settle', url: '/accounts/gst-returns/', done: 'GST settled', body: () => ({ first: g.first }), about: <><p>The credit is used, and {money(f.to_pay)} moves to “{g.payable.name}”.</p><p className="mt-2 text-ink-2">Enter every bill, and add the student fees, before you settle. Compare the purchases with GSTR-2B too. After this, no invoice of these days can be made or cancelled.</p></> })}>Settle this period</button>}
              {manage && done && !done.filed_on && (
                <div className="flex flex-wrap gap-3">
                  <button type="button" className="btn-main flex-1" onClick={() => ask({ title: 'Record that it is filed', submit: 'Save', url: `/accounts/gst-returns/${done.id}/filed/`, done: 'Saved', values: { filed_on: todayBox() }, about: <p>File it on the GST website first. This only keeps a note of it, and the period can no longer be opened.</p>, fields: [{ name: 'filed_on', label: 'Filed on', type: 'date', required: true }, { name: 'reference', label: 'Reference number (ARN)' }] })}>I have filed it</button>
                  <button type="button" className="btn-plain flex-1" onClick={() => ask({ title: 'Open this period again?', submit: 'Open again', danger: true, url: `/accounts/gst-returns/${done.id}/reopen/`, done: 'Opened again', about: <p>Its entry is undone, and you settle it again after your changes.</p>, fields: [{ name: 'note', label: 'Reason', required: true }] })}>Open again</button>
                </div>
              )}
              {done?.entry && can('books.view') && <p><Link to={`/accounts/entries/${done.entry}`} className="link">Open its journal entry</Link></p>}
            </div>
          </Panel>
          {owed > 0 && (
            <Panel title="Still to pay" icon="wallet">
              <div className="space-y-3 p-5">
                <p className="font-display text-2xl font-semibold tabular-nums">{money(owed)}</p>
                <p className="text-ink-2">Settled, and not paid to the government yet.</p>
                {can('voucher.create') && <Link className="btn-plain w-full" to={`/accounts/vouchers/new?${new URLSearchParams({ type: 'payment', debit: g.payable.id, name: g.payable.name, amount: g.payable.left, note: 'GST paid to the government' })}`}>Record the payment</Link>}
              </div>
            </Panel>
          )}
        </div>
      </div>
      <Panel title="Values for GSTR-3B" icon="file" action={<PrintButton />}>
        <Table heads={['', 'Value', 'CGST', 'SGST', 'IGST']} rows={values.map(([name, v]) => [name, some(v.taxable), some(v.cgst), some(v.sgst), some(v.igst)])} />
      </Panel>
      {g.others.length > 0 && <Panel title="Sales to other states, to people without a GSTIN" icon="file"><Table heads={['State', 'Value', 'IGST']} rows={g.others.map((o) => [o.place_name, money(o.taxable), money(o.igst)])} /></Panel>}
      {asked}
    </div>
  )
}

/** A small table of numbers: the first column is words. */
function Table({ heads, rows, words = 1 }: { heads: string[]; rows: ReactNode[][]; words?: number }) {
  return (
    <div className="overflow-x-auto px-5 py-3">
      <table className="w-full text-left">
        <thead className="text-xs text-ink-2"><tr>{heads.map((h, n) => <th key={n} scope="col" className={`py-2 font-medium ${n < words ? 'pr-4' : 'pl-4 text-right'}`}>{h || <span className="sr-only">What</span>}</th>)}</tr></thead>
        <tbody className="divide-y divide-line border-t border-line tabular-nums">{rows.map((r, n) => <tr key={n}>{r.map((c, m) => <td key={m} className={`py-2.5 ${m < words ? 'pr-4' : 'pl-4 text-right whitespace-nowrap'}`}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

const span = (g: GstPeriod) => `from=${g.first}&to=${g.last}`

function Rows({ of: g, side }: { of: GstPeriod; side: 'sale' | 'purchase' }) {
  const isSale = side === 'sale'
  const show = useSearchParams()[0].get('show')
  return (
    <DataList<TaxRow>
      url="/accounts/gst-lines/"
      fixed={{ side, from: g.first, to: g.last }}
     
      search="Search name, number or GSTIN"
      action={<FileButton path={`/accounts/gst-lines/?side=${side}&${span(g)}${show ? `&show=${show}` : ''}`} />}
      kpis={isSale
        ? [{ show: 'b2b', label: 'To those with a GSTIN (B2B)', icon: 'badge' }, { show: 'b2cs', label: 'To others (B2C)', icon: 'users' }, { show: 'b2cl', label: 'Large, to another state', icon: 'layers' }, { show: 'free', label: 'Nil, exempt or outside', icon: 'file' }]
        : [{ show: 'claimed', label: 'Claimed back', icon: 'check', tone: 'ok' }, { show: 'held', label: 'On hold', icon: 'clock', tone: 'warn' }, { show: 'not_claimed', label: 'Not claimed', icon: 'close' }, { show: 'reverse', label: 'Reverse charge', icon: 'back' }]}
      columns={[
        { head: isSale ? 'Document' : 'Bill', cell: (x) => <><Link to={x.bill ? `/accounts/${isSale ? 'invoices' : 'bills'}/${x.bill}` : `/accounts/entries/${x.entry}`} className="link">{x.number}</Link><p className="text-xs text-ink-2">{day(x.day)}</p></> },
        { head: isSale ? 'To' : 'From', cell: (x) => <><p className="font-medium">{x.name}</p><p className="text-xs text-ink-2">{[x.gstin, x.place_name].filter(Boolean).join(' · ')}</p></> },
        { head: 'Rate', cell: (x) => <><p>{Number(x.rate) ? percent(x.rate) : x.kind_label}</p>{x.hsn && <p className="text-xs text-ink-2">{x.hsn}</p>}</> },
        { head: 'Before GST', sort: 'taxable', right: true, cell: (x) => money(x.taxable) },
        ...HEADS.map((h) => ({ head: h.label, right: true, cell: (x: TaxRow) => some(x[h.key]) })),
        ...(isSale ? [] : [{ head: 'Credit', cell: (x: TaxRow) => (!Number(x.cgst) && !Number(x.igst) ? '–' : <Badge value={!x.is_claimed ? 'ended' : x.month ? 'paid' : 'pending'}>{!x.is_claimed ? 'Not claimed' : x.month ? 'Claimed' : 'On hold'}</Badge>) }]),
      ]}
      empty={isSale ? 'No sale in this period.' : 'No bill in this period.'}
    />
  )
}

function Sales({ of: g }: { of: GstPeriod }) {
  const query = useApi<GstSales>(`/accounts/gst/sales/?${span(g)}`)
  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-ink-2">These are the tables of GSTR-1. Student fees count as sales to people without a GSTIN, once you have added them to the books.</p>
      <Rows of={g} side="sale" />
      <Loaded query={query}>
        {(s) => (
          <>
            {s.small.length > 0 && <Panel title="To people without a GSTIN, by state" icon="users" action={<FileButton path={`/accounts/gst/sales/?${span(g)}&file=small`} />}><Table heads={['State', 'Rate', 'Before GST', 'CGST', 'SGST', 'IGST']} words={2} rows={s.small.map((r) => [r.place_name, percent(r.rate), money(r.taxable), some(r.cgst), some(r.sgst), some(r.igst)])} /></Panel>}
            {s.hsn.length > 0 && <Panel title="By HSN or SAC code" icon="layers" action={<FileButton path={`/accounts/gst/sales/?${span(g)}&file=hsn`} />}><Table heads={['Buyers', 'Code', 'Rate', 'Quantity', 'Before GST', 'CGST', 'SGST', 'IGST']} words={3} rows={s.hsn.map((r) => [r.business ? 'With GSTIN' : 'Others', r.hsn || 'No code', percent(r.rate), Number(r.units), money(r.taxable), some(r.cgst), some(r.sgst), some(r.igst)])} /></Panel>}
            {s.documents.length > 0 && <Panel title="Numbers used" icon="file"><Table heads={['Kind', 'First', 'Last', 'How many', 'Cancelled']} words={3} rows={s.documents.map((d) => [d.name, d.first, d.last, d.count, d.cancelled])} /></Panel>}
          </>
        )}
      </Loaded>
    </div>
  )
}

function Purchases({ of: g }: { of: GstPeriod }) {
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-ink-2">Compare these with GSTR-2B on the GST website. If a bill is not there yet, open it and put its GST on hold. What is on hold is shown in every period until you release it.</p>
      <Rows of={g} side="purchase" />
    </div>
  )
}

function Past() {
  const opens = useCan()('books.view')
  return (
    <DataList<GstReturn>
      url="/accounts/gst-returns/"
     
      columns={[
        { head: 'Period', cell: (r) => <Link to={`?on=${r.first}`} className="link">{spanText(r.first, r.last)}</Link> },
        { head: 'To pay', right: true, cell: (r) => <span className="font-medium">{money(r.to_pay)}</span> },
        { head: 'Status', cell: (r) => <><Badge value={r.filed_on ? 'paid' : 'pending'}>{r.filed_on ? 'Filed' : 'Settled, not filed'}</Badge>{r.filed_on && <p className="mt-1 text-xs text-ink-2">{[day(r.filed_on), r.reference].filter(Boolean).join(', ')}</p>}</> },
        { head: 'Settled by', cell: (r) => r.by || '–' },
        ...(opens ? [{ head: 'Entry', right: true, cell: (r: GstReturn) => r.entry && <Link to={`/accounts/entries/${r.entry}`} className="link">Open</Link> }] : []),
      ]}
      empty="No period is settled yet."
    />
  )
}
