import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { IconName } from '../../components/icons'
import { PanelCards } from '../../components/Panels'
import { Empty, Loaded, PageHead, Panel, Tile } from '../../components/ui'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import { day } from '../hr/options'
import { NumberCard } from '../hr/parts'
import { Sums } from '../hr/Sums'
import { MonthChart } from './MonthChart'
import { side } from './parts'
import type { AccountsDashboard } from './types'

function Fact({ icon, value, label }: { icon: IconName; value: ReactNode; label: string }) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <Tile icon={icon} />
      <span className="min-w-0"><span className="block font-display text-xl font-semibold break-words tabular-nums">{value}</span><span className="block text-ink-2">{label}</span></span>
    </div>
  )
}

export default function AccountsDashboardPage() {
  const me = useMe()
  return (
    <>
      <PageHead title="Accounts" note={`The books of ${me.academy.name}. Everything here comes from posted entries.`} />
      <PanelCards />
      <Loaded query={useApi<AccountsDashboard>('/accounts/dashboard/')}>
        {(d) => (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {!!d.payouts?.waiting && <NumberCard to="/accounts/payments?show=waiting" icon="clock" value={d.payouts.waiting} label="Payments to approve" tone="warn" />}
              {!!d.payouts?.to_pay && <NumberCard to="/accounts/payments?show=approved" icon="wallet" value={money(d.payouts.to_pay_sum)} label={`Approved and to be paid (${d.payouts.to_pay})`} tone="warn" />}
              {!!d.vouchers?.waiting && <NumberCard to="/accounts/vouchers?show=waiting" icon="file" value={d.vouchers.waiting} label="Vouchers waiting for approval" tone="warn" />}
              {!!d.to_approve && <NumberCard to="/accounts/approvals" icon="check" value={d.to_approve} label="Waiting for your approval" tone="warn" />}
              {!!d.vouchers?.draft && <NumberCard to="/accounts/vouchers?show=draft" icon="pencil" value={d.vouchers.draft} label="Vouchers not sent yet" />}
              {!!d.late?.bills && <NumberCard to="/accounts/bills?show=overdue" icon="alert" value={d.late.bills} label="Bills past their day" tone="bad" />}
              {!!d.late?.invoices && <NumberCard to="/accounts/invoices?show=overdue" icon="alert" value={d.late.invoices} label="Invoices past their day" tone="bad" />}
              {d.gst && <NumberCard to={d.gst.what === 'settle' ? '/accounts/gst' : `/accounts/gst?on=${d.gst.first}`} icon="shield" value={day(d.gst.due.gstr3b)} label={d.gst.what === 'settle' ? 'GST return due, not settled yet' : 'GST return due, settled but not filed'} tone="warn" />}
              {!!d.bank_rows?.rows && d.bank_rows.ledger && <NumberCard to={`/accounts/bank/${d.bank_rows.ledger}`} icon="card" value={d.bank_rows.rows} label="Bank rows to match" tone="warn" />}
              {d.cash !== undefined && <NumberCard to="/accounts/bank" icon="wallet" value={money(d.cash)} label="Cash in hand" />}
              {d.bank !== undefined && <NumberCard to="/accounts/bank" icon="card" value={money(d.bank)} label="In the bank" />}
              {d.customers_to_pay !== undefined && <NumberCard to="/accounts/invoices?show=open" icon="down" value={money(d.customers_to_pay)} label="Customers still to pay you" />}
              {d.vendors_to_pay !== undefined && <NumberCard to="/accounts/bills?show=open" icon="file" value={money(d.vendors_to_pay)} label="Vendors still to be paid" />}
              {d.salaries_to_pay !== undefined && <Fact icon="badge" value={money(d.salaries_to_pay)} label="Salaries still to pay" />}
              {d.claims_to_pay !== undefined && <Fact icon="users" value={money(d.claims_to_pay)} label="Staff claims still to pay" />}
              {d.taxes_to_pay !== undefined && <Fact icon="shield" value={money(d.taxes_to_pay)} label="PF, ESI and taxes still to pay" />}
            </div>
            {!!Number(d.opening_gap ?? 0) && <p className="rounded-xl bg-warn-bg px-4 py-3">Your opening balances do not match by {side(d.opening_gap!)}. <Link to="/accounts/settings?tab=openings" className="link">Check them</Link></p>}
            {d.year && (
              <div className="grid items-start gap-6 xl:grid-cols-[1fr_2fr]">
                <Panel title={`Earned and spent in ${d.year.label}`} icon="chart" action={<Link to="/accounts/reports?tab=profit-and-loss" className="link">Open report</Link>}>
                  <Sums rows={[['Income', d.year.income], ['Expenses', -Number(d.year.expense)]]} total={[Number(d.year.surplus) < 0 ? 'Loss' : 'Surplus', d.year.surplus]} />
                  <p className="border-t border-line px-5 py-3 text-ink-2">Income counts when it is earned and expenses when they are owed, so this is not the same as money in the bank. Student fees count once you add them, under Payments received.</p>
                </Panel>
                <Panel title="Last twelve months" icon="chart">{d.months && <MonthChart months={d.months} />}</Panel>
              </div>
            )}
            {d.latest && (
              <Panel title="Latest entries" icon="file" action={<Link to="/accounts/journal" className="link">Journal</Link>}>
                {d.latest.length ? (
                  <ul className="divide-y divide-line">{d.latest.map((e) => <li key={e.id} className="flex justify-between gap-4 px-5 py-3"><span className="min-w-0"><Link to={`/accounts/entries/${e.id}`} className="link block break-words">{e.note}</Link><span className="text-xs text-ink-2">{e.code}, {day(e.date)}</span></span><span className="tabular-nums">{money(e.total)}</span></li>)}</ul>
                ) : <Empty icon="file">Nothing is posted yet. Begin with your opening balances in Accounts settings.</Empty>}
              </Panel>
            )}
          </div>
        )}
      </Loaded>
    </>
  )
}
