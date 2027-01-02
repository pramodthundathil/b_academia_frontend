import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { DataList } from '../../components/DataList'
import type { Ask } from '../hr/parts'
import { act } from '../../components/toast'
import { Badge, Crumb, Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { money, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { day } from '../hr/options'
import { Press, useAsk } from '../hr/parts'
import { Tabs } from '../people/report'
import { MatchDialog } from './MatchDialog'
import { some, spanText } from './parts'
import { StatementUpload } from './StatementUpload'
import type { BankCheck, BankRow, BankStatement, BankSummary, BookLine } from './types'

/** One bank account: what its statement shows beside what the books say. */
export default function BankMatchPage() {
  const { id = '' } = useParams()
  const match = useCan()('bank.match')
  const [params, setParams] = useSearchParams()
  const until = params.get('until') ?? ''
  const wanted = params.get('tab') ?? ''
  const query = useApi<BankSummary>(`/accounts/bank-summary/?ledger=${id}${until ? `&until=${until}` : ''}`)
  const [ask, asked] = useAsk()
  return (
    <Loaded query={query}>
      {(s) => {
        const isNew = !s.first
        const tabs = [
          ...(isNew ? [] : [{ key: '', label: `To match${s.not_in_books ? ` (${s.not_in_books})` : ''}` }, { key: 'matched', label: 'Matched' }, { key: 'books', label: 'Only in the books' }]),
          ...(match ? [{ key: 'upload', label: 'Add a statement' }] : []),
          ...(isNew ? [] : [{ key: 'statements', label: 'Statements' }, { key: 'checks', label: 'Finished' }]),
        ]
        const tab = tabs.find((t) => t.key === wanted)?.key ?? tabs[0]?.key
        return (
          <>
            <div>
              <Crumb to="/accounts/bank">Bank and cash</Crumb>
              <PageHead title={s.ledger.name} note={`Compare your bank statement with the books.${s.checked_until ? ` Both agree until ${day(s.checked_until)}.` : ''}`}>
                <Link to={`/accounts/ledgers/${id}`} className="btn-plain">See it in the books</Link>
                {match && !isNew && <button type="button" className="btn-plain" onClick={() => void auto(id)}>Match again by itself</button>}
              </PageHead>
            </div>
            {!isNew && <Agree of={s} until={until} ask={ask} set={(v) => setParams((old) => { const next = new URLSearchParams(old); if (v) next.set('until', v); else next.delete('until'); return next }, { replace: true })} />}
            {tabs.length > 1 && <Tabs name={s.ledger.name} tabs={tabs} now={tab ?? ''} />}
            {tab === undefined && <p className="card p-6 text-ink-2">No statement was added yet.</p>}
            {tab === 'upload' && <StatementUpload ledger={id} />}
            {tab === '' && <ToMatch ledger={id} />}
            {tab === 'matched' && <Matched ledger={id} ask={ask} />}
            {tab === 'books' && <OnlyInBooks ledger={id} ask={ask} />}
            {tab === 'statements' && <Statements ledger={id} ask={ask} />}
            {tab === 'checks' && <Checks ledger={id} ask={ask} />}
            {asked}
          </>
        )
      }}
    </Loaded>
  )
}

const auto = (ledger: string) => act(() => api.post(`/accounts/bank-lines/auto/?ledger=${ledger}`), 'Looked for matches again')

/** From what the books say to what the bank should show. */
function Agree({ of: s, until, set, ask }: { of: Extract<BankSummary, { first: string }>; until: string; set: (v: string) => void; ask: (a: Ask) => void }) {
  const match = useCan()('bank.match')
  const isEqual = s.difference !== null && !Number(s.difference)
  const isDone = !!s.checked_until && s.checked_until >= s.until
  const rows: [string, string, number | string][] = [
    ['In your books', '', s.books],
    ['Money in that the bank does not show yet', 'taken off', -Number(s.not_in_bank_in)],
    ['Money out that the bank does not show yet', 'such as a cheque nobody cashed', s.not_in_bank_out],
    ['Money in that is only in the bank', 'not in your books', s.not_in_books_in],
    ['Money out that is only in the bank', 'such as charges', -Number(s.not_in_books_out)],
  ]
  return (
    <Panel title={`Do they agree on ${day(s.until)}?`} icon="check" className="mb-6" action={<label className="flex items-center gap-2"><span className="text-xs text-ink-2">On</span><input type="date" className="input w-auto" min={s.first} max={s.last} value={until || s.until} onChange={(e) => set(e.target.value)} /></label>}>
      <div className="grid gap-6 p-5 lg:grid-cols-[2fr_1fr]">
        <dl className="space-y-2">
          {rows.filter(([, , value], n) => !n || Number(value)).map(([name, note, value]) => <div key={name} className="flex justify-between gap-4"><dt>{name}{note && <span className="text-ink-2"> ({note})</span>}</dt><dd className="whitespace-nowrap tabular-nums">{money(value)}</dd></div>)}
          <div className="flex justify-between gap-4 border-t border-line pt-2 font-medium"><dt>So the bank should show</dt><dd className="whitespace-nowrap tabular-nums">{money(s.expected)}</dd></div>
          <div className="flex justify-between gap-4 font-medium"><dt>The bank shows</dt><dd className="whitespace-nowrap tabular-nums">{s.bank === null ? 'Not in the file' : money(s.bank)}</dd></div>
        </dl>
        <div className={`flex flex-col justify-center gap-3 rounded-xl p-4 ${isEqual && !s.not_in_books ? 'bg-ok-bg' : 'bg-warn-bg'}`}>
          <p className="font-medium">{isDone ? 'Finished. These days are fixed.' : s.not_in_books ? `${s.not_in_books} ${s.not_in_books === 1 ? 'row of the bank is' : 'rows of the bank are'} not matched yet.` : s.difference === null ? 'Type the bank’s balance to compare them.' : isEqual ? 'They agree.' : `They differ by ${money(Math.abs(Number(s.difference)))}.`}</p>
          {!isDone && !isEqual && s.difference !== null && !s.not_in_books && <p className="text-xs">Check the opening balance of this account first. After that, look for something in the books with a wrong date or amount.</p>}
          {match && !isDone && !s.not_in_books && (isEqual || s.difference === null) && <button type="button" className="btn-main" onClick={() => ask({ title: `Finish until ${day(s.until)}?`, submit: 'Finish', url: `/accounts/bank-checks/?ledger=${s.ledger.id}`, done: 'Finished', body: (d) => ({ until: s.until, ...(s.bank === null && { bank: d.bank }) }), fields: s.bank === null ? [{ name: 'bank', label: `Balance that the bank shows on ${day(s.until)}`, type: 'number', step: '0.01', required: true }] : [], about: <p>What is matched until then can no longer be changed. You can open it again with a reason.</p> })}>Finish until this day</button>}
        </div>
      </div>
      {s.older > 0 && <p className="border-t border-line px-5 py-3 text-ink-2">{s.older} older {s.older === 1 ? 'line' : 'lines'} of the books, from before your first statement, {s.older === 1 ? 'is' : 'are'} taken as being in the bank.</p>}
    </Panel>
  )
}

const Amounts = [
  { head: 'In', right: true, cell: (r: { amount: string }) => (Number(r.amount) > 0 ? <span className="font-medium whitespace-nowrap text-ok tabular-nums">{money(r.amount)}</span> : '–') },
  { head: 'Out', right: true, cell: (r: { amount: string }) => (Number(r.amount) < 0 ? <span className="font-medium whitespace-nowrap tabular-nums">{money(-Number(r.amount))}</span> : '–') },
]
const What = ({ of: r }: { of: BankRow }) => <><p className="break-words">{r.text || '–'}</p>{r.reference && <p className="text-xs break-all text-ink-2">{r.reference}</p>}</>

function ToMatch({ ledger }: { ledger: string }) {
  const match = useCan()('bank.match')
  const [open, setOpen] = useState<BankRow[] | null>(null)
  return (
    <>
      <p className="mb-4 max-w-3xl text-ink-2">The bank shows these, and they were not found in your books. Press Match to find them, or to add what is missing.</p>
      <DataList<BankRow>
        url="/accounts/bank-lines/"
        fixed={{ ledger, show: 'open' }}
       
        search="Search text or reference"
        pick={match ? { name: (r) => `${r.text} ${money(r.amount)}`, bar: (rows, done) => <button type="button" className="btn-plain" onClick={() => { setOpen(rows); done() }}>Match these together</button> } : undefined}
        columns={[
          { head: 'Date', sort: 'day', cell: (r) => day(r.day) },
          { head: 'What the bank wrote', cell: (r) => <What of={r} /> },
          ...Amounts,
          { head: 'Actions', right: true, cell: (r) => (r.voucher && !['cancelled', 'reversed'].includes(r.voucher.status) ? <><Badge value={r.voucher.status === 'waiting' ? 'pending' : r.voucher.status}>{r.voucher.status_label}</Badge><p className="mt-1"><Link to={`/accounts/vouchers/${r.voucher.id}`} className="link text-xs">Open its voucher</Link></p></> : match && <Press about={`${r.text} ${money(r.amount)}`} onClick={() => setOpen([r])}>Match</Press>) },
        ]}
        empty="Everything in your statements is matched."
      />
      {open && <MatchDialog key={open.map((r) => r.id).join()} ledger={ledger} rows={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function Matched({ ledger, ask }: { ledger: string; ask: (a: Ask) => void }) {
  const can = useCan()
  return (
    <DataList<BankRow>
      url="/accounts/bank-lines/"
      fixed={{ ledger, show: 'matched' }}
     
      search="Search text or reference"
      columns={[
        { head: 'Date', sort: 'day', cell: (r) => day(r.day) },
        { head: 'In the bank', cell: (r) => <What of={r} /> },
        ...Amounts,
        { head: 'In the books', cell: (r) => <>{r.match?.entries.map((e) => <p key={e.id}>{can('books.view') ? <Link to={`/accounts/entries/${e.entry}`} className="link">{e.code}</Link> : e.code} <span className="text-ink-2">{e.note}, {day(e.date)}</span></p>)}<p className="text-xs text-ink-2">{r.match?.how_label}{r.match?.by && `, ${r.match.by}`}</p></> },
        ...(can('bank.match') ? [{ head: 'Actions', right: true, cell: (r: BankRow) => r.match && <Press bad about={`${r.text} ${money(r.amount)}`} onClick={() => ask({ title: 'Take this match apart?', submit: 'Take apart', danger: true, how: 'delete', url: `/accounts/bank-matches/${r.match!.id}/`, done: 'No longer matched', about: <p>Only the link between both is removed. The entry stays in the books.</p> })}>Undo</Press> }] : []),
      ]}
      empty="Nothing is matched yet."
    />
  )
}

function OnlyInBooks({ ledger, ask }: { ledger: string; ask: (a: Ask) => void }) {
  const can = useCan()
  return (
    <>
      <p className="mb-4 max-w-3xl text-ink-2">Your books have these, but the bank does not show them. A new cheque or payment can take some days. If one stays here for long, it may have failed, or have a wrong date or amount.</p>
      <DataList<BookLine>
        url="/accounts/book-lines/"
        fixed={{ ledger }}
       
        search="Search note, number or reference"
        kpis={[{ show: 'recent', label: 'Since your first statement', icon: 'clock', tone: 'warn' }, { show: 'older', label: 'Before it', icon: 'calendar' }]}
        pick={can('bank.match') ? { name: (x) => `${x.code} ${money(x.amount)}`, bar: (rows, done) => <button type="button" className="btn-plain" disabled={rows.length < 2} onClick={() => ask({ title: 'Do these cancel each other?', submit: 'Yes, match them', url: '/accounts/bank-matches/', done: 'Matched', then: done, body: () => ({ ledger, bank: [], books: rows.map((x) => x.id) }), about: <p>Use this when the bank never saw them, such as a payment and its correction. Together they must come to nothing.</p> })}>They cancel each other</button> } : undefined}
        columns={[
          { head: 'Date', sort: 'day', cell: (x) => day(x.date) },
          { head: 'Entry', cell: (x) => <>{can('books.view') ? <Link to={`/accounts/entries/${x.entry}`} className="link">{x.code}</Link> : x.code}<p>{x.note}</p>{x.reference && <p className="text-xs text-ink-2">{x.reference}</p>}</> },
          ...Amounts,
        ]}
        empty="The bank shows everything that is in your books."
      />
    </>
  )
}

function Statements({ ledger, ask }: { ledger: string; ask: (a: Ask) => void }) {
  const match = useCan()('bank.match')
  return (
    <DataList<BankStatement>
      url="/accounts/bank-statements/"
      fixed={{ ledger }}
     
      columns={[
        { head: 'File', cell: (s) => <span className="font-medium break-all">{s.file_name}</span> },
        { head: 'Days', cell: (s) => spanText(s.first, s.last) },
        { head: 'Rows added', right: true, cell: (s) => <>{s.added}{s.known > 0 && <p className="text-xs text-ink-2">{s.known} were here already</p>}</> },
        { head: 'Added', cell: (s) => <><p>{when(s.created_at)}</p><p className="text-xs text-ink-2">{s.by}</p></> },
        ...(match ? [{ head: 'Actions', right: true, cell: (s: BankStatement) => <Press bad about={s.file_name} onClick={() => ask({ title: 'Remove this statement?', submit: 'Remove', danger: true, how: 'delete', url: `/accounts/bank-statements/${s.id}/`, done: 'Statement removed', about: <p>Its rows go, and so do their matches. Nothing in the books changes.</p> })}>Remove</Press> }] : []),
      ]}
      empty="No statement was added yet."
    />
  )
}

function Checks({ ledger, ask }: { ledger: string; ask: (a: Ask) => void }) {
  const match = useCan()('bank.match')
  return (
    <DataList<BankCheck>
      url="/accounts/bank-checks/"
      fixed={{ ledger }}
     
      columns={[
        { head: 'Until', cell: (c) => <span className="font-medium">{day(c.until)}</span> },
        { head: 'In the books', right: true, cell: (c) => money(c.books) },
        { head: 'In the bank', right: true, cell: (c) => money(c.bank) },
        { head: 'Not in the bank yet', right: true, cell: (c) => some(c.waiting) },
        { head: 'Finished', cell: (c) => <><p>{when(c.created_at)}</p><p className="text-xs text-ink-2">{c.by}</p></> },
        ...(match ? [{ head: 'Actions', right: true, cell: (c: BankCheck) => <Press bad about={day(c.until)} onClick={() => ask({ title: `Open ${day(c.until)} again?`, submit: 'Open again', danger: true, url: `/accounts/bank-checks/${c.id}/open/`, done: 'Opened again', fields: [{ name: 'note', label: 'Reason', required: true }] })}>Open again</Press> }] : []),
      ]}
      empty="No day is finished yet."
    />
  )
}
