import type { ReactNode } from 'react'
import { Fragment } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Empty, Loaded, PageHead } from '../../components/ui'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import { day } from '../hr/options'
import { FileButton, Period, PrintButton, some, spanText, usePeriod, withPeriod } from './parts'
import type { AmountRow, BalanceSheet, LedgerKind, ProfitAndLoss, TrialBalance } from './types'

const TABS = [
  { key: 'trial-balance', label: 'Trial balance' },
  { key: 'profit-and-loss', label: 'Profit and loss' },
  { key: 'balance-sheet', label: 'Balance sheet' },
]

export default function AccountsReportsPage() {
  const [params] = useSearchParams()
  const now = TABS.find((t) => t.key === params.get('tab'))?.key ?? TABS[0].key
  const { query } = usePeriod()
  const url = withPeriod(`/accounts/reports/${now}/`, query)
  const keep = (tab: string) => `?${new URLSearchParams([['tab', tab], ...query])}`
  return (
    <>
      <div>
        <PageHead title="Reports" note="Worked out from posted entries only." />
        <nav aria-label="Reports" className="pills mb-5 w-fit max-w-full">{TABS.map((t) => <Link key={t.key} to={keep(t.key)} aria-current={t.key === now ? 'page' : undefined} className="pill">{t.label}</Link>)}</nav>
        <Period onlyEnd={now === 'balance-sheet'}><FileButton path={url} /><PrintButton /></Period>
      </div>
      {now === 'trial-balance' ? <Trial url={url} /> : now === 'profit-and-loss' ? <Result url={url} /> : <Sheet url={url} />}
    </>
  )
}

function Paper({ title, when, children }: { title: string; when: string; children: ReactNode }) {
  const me = useMe()
  return (
    <article className="paper card overflow-x-auto p-5 sm:p-8">
      <header className="mb-5 text-center"><p className="font-display text-lg font-semibold">{me.academy.name}</p><h2 className="text-base">{title}</h2><p className="text-ink-2">{when}</p></header>
      {children}
    </article>
  )
}
const Name = ({ of: r }: { of: { id: string | null; name: string } }) => (r.id ? <Link to={`/accounts/ledgers/${r.id}`} className="hover:underline">{r.name}</Link> : r.name)
const cell = 'py-2 pl-4 text-right whitespace-nowrap'

function Trial({ url }: { url: string }) {
  return (
    <Loaded query={useApi<TrialBalance>(url)}>
      {(t) => (
        <Paper title="Trial balance" when={spanText(t.from, t.to)}>
          {t.rows.length ? (
            <table className="w-full min-w-[44rem] text-left tabular-nums">
              <thead className="text-xs text-ink-2">
                <tr><th rowSpan={2} scope="col" className="py-2 align-bottom font-medium">Ledger</th>{['Opening', 'In these days', 'Closing'].map((h) => <th key={h} colSpan={2} scope="colgroup" className="py-1 pl-4 text-center font-medium">{h}</th>)}</tr>
                <tr>{[0, 1, 2].map((n) => <Fragment key={n}><th scope="col" className={`${cell} font-medium`}>Debit</th><th scope="col" className={`${cell} font-medium`}>Credit</th></Fragment>)}</tr>
              </thead>
              <tbody className="divide-y divide-line border-y border-line">
                {t.rows.map((r) => <tr key={r.id ?? 'earlier'}><th scope="row" className="py-2 font-normal"><Name of={r} /></th>{sides(r.opening)}<td className={cell}>{some(r.debit)}</td><td className={cell}>{some(r.credit)}</td>{sides(r.closing)}</tr>)}
              </tbody>
              <tfoot className="font-semibold"><tr><th scope="row" className="py-2">Total</th>{([t.totals.opening_debit, t.totals.opening_credit, t.totals.debit, t.totals.credit, t.totals.closing_debit, t.totals.closing_credit]).map((v, n) => <td key={n} className={cell}>{money(v)}</td>)}</tr></tfoot>
            </table>
          ) : <Empty icon="chart">Nothing is posted until then.</Empty>}
        </Paper>
      )}
    </Loaded>
  )
}
const sides = (value: string) => <><td className={cell}>{Number(value) > 0 ? money(value) : '–'}</td><td className={cell}>{Number(value) < 0 ? money(-Number(value)) : '–'}</td></>

/** The ledgers of one kind under their groups, and what they make. */
function Part({ title, rows, kind, total, more }: { title: string; rows: AmountRow[]; kind: LedgerKind; total: string; more?: [string, string][] }) {
  const mine = rows.filter((r) => r.kind === kind)
  return (
    <table className="w-full text-left tabular-nums">
      <caption className="border-b border-line pb-2 text-left font-display text-base font-semibold">{title}</caption>
      <tbody>
        {mine.map((r, n) => (
          <Fragment key={r.id}>
            {r.group !== mine[n - 1]?.group && <tr><th scope="rowgroup" colSpan={2} className="pt-3 pb-1 text-xs font-medium text-ink-2">{r.group}</th></tr>}
            <tr><th scope="row" className="py-1.5 font-normal"><Name of={r} /></th><td className={cell}>{money(r.amount)}</td></tr>
          </Fragment>
        ))}
        {more?.map(([name, value]) => <tr key={name}><th scope="row" className="py-1.5 font-normal">{name}</th><td className={cell}>{money(value)}</td></tr>)}
        {!mine.length && !more?.length && <tr><td className="py-3 text-ink-2">Nothing</td></tr>}
      </tbody>
      <tfoot className="border-t border-line font-semibold"><tr><th scope="row" className="py-2">Total</th><td className={cell}>{money(total)}</td></tr></tfoot>
    </table>
  )
}

function Result({ url }: { url: string }) {
  return (
    <Loaded query={useApi<ProfitAndLoss>(url)}>
      {(p) => (
        <Paper title="Profit and loss" when={spanText(p.from, p.to)}>
          <div className="grid items-start gap-8 md:grid-cols-2"><Part title="Income" rows={p.rows} kind="income" total={p.income} /><Part title="Expenses" rows={p.rows} kind="expense" total={p.expense} /></div>
          <p className="mt-6 flex justify-between gap-4 rounded-xl bg-canvas px-4 py-3 font-display text-base font-semibold"><span>{Number(p.surplus) < 0 ? 'Loss' : 'Surplus'}</span><span className="tabular-nums">{money(Math.abs(Number(p.surplus)))}</span></p>
        </Paper>
      )}
    </Loaded>
  )
}

const together = (...values: string[]) => (values.reduce((n, v) => n + Math.round(Number(v) * 100), 0) / 100).toFixed(2)
function Sheet({ url }: { url: string }) {
  return (
    <Loaded query={useApi<BalanceSheet>(url)}>
      {(b) => (
        <Paper title="Balance sheet" when={`On ${day(b.to)}`}>
          <div className="grid items-start gap-8 md:grid-cols-2">
            <Part title="Assets" rows={b.rows} kind="asset" total={b.assets} />
            <div className="space-y-6">
              <Part title="Liabilities" rows={b.rows} kind="liability" total={b.liabilities} />
              <Part title="Equity and funds" rows={b.rows} kind="equity" total={together(b.equity, b.result)} more={[[Number(b.result) < 0 ? 'Loss not closed yet' : 'Surplus not closed yet', b.result]]} />
              <p className="flex justify-between gap-4 rounded-xl bg-canvas px-4 py-3 font-semibold"><span>Liabilities and equity</span><span className="tabular-nums">{money(together(b.liabilities, b.equity, b.result))}</span></p>
            </div>
          </div>
          {Number(b.difference) ? <p role="alert" className="mt-6 rounded-xl bg-bad-bg px-4 py-3 text-bad">The two sides differ by {money(b.difference)}. Tell support.</p> : null}
        </Paper>
      )}
    </Loaded>
  )
}
