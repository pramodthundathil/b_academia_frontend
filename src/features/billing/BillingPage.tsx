import { DataList } from '../../components/DataList'
import { Badge, Details, Loaded, PageHead } from '../../components/ui'
import { date, money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Invoice, Subscription } from '../../lib/types'
import { PayButton } from './PayButton'

const BAR = { ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad' }

export default function BillingPage() {
  const can = useCan()
  const query = useApi<Subscription>('/academy/subscription/')
  return (
    <>
      <PageHead title="Plan and billing" note="What your academy pays for B Academia." />
      <Loaded query={query}>
        {(s) => (
          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            <section className="card">
              <h2 className="mb-3 text-base">Your plan</h2>
              <Details
                items={[
                  ['Plan', `${s.plan} – ${s.period}`],
                  ['Status', <Badge key="s" value={s.status} />],
                  s.status === 'trial' ? ['Trial ends', date(s.trial_ends_at)] : ['Paid until', date(s.paid_until)],
                  ['Next bill', `${money(s.next_bill)} including ${money(s.next_bill_gst)} GST`],
                  ...(s.discount ? [['Discount', s.discount] as [string, string]] : []),
                ]}
              />
              {s.paid_ahead && s.status === 'trial' && <p className="mt-3 text-ok">Paid. Your plan starts when the trial ends.</p>}
            </section>
            <section className="card">
              <h2 className="mb-3 text-base">Usage</h2>
              <ul className="space-y-3">
                {s.usage.map((u) => (
                  <li key={u.label}>
                    <p className="flex justify-between">
                      <span>{u.label}</span>
                      <span className="text-ink-2">
                        {u.used} of {u.limit}
                      </span>
                    </p>
                    <div className="h-2 overflow-hidden rounded-full bg-neutral-bg">
                      <div className={`h-full ${BAR[u.state]}`} style={{ width: `${u.bar}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </Loaded>
      <h2 className="mb-3 text-lg">Invoices</h2>
      <DataList<Invoice>
        url="/academy/invoices/"
        columns={[
          { head: 'Invoice', cell: (i) => <span className="font-medium">{i.number}</span> },
          { head: 'Plan', cell: (i) => `${i.plan} – ${i.period_label}` },
          { head: 'Issued', cell: (i) => date(i.issued_at) },
          { head: 'Due', cell: (i) => date(i.due_at) },
          { head: 'Status', cell: (i) => <Badge value={i.status} /> },
          { head: 'GST', right: true, cell: (i) => money(i.tax, i.currency) },
          { head: 'Total', right: true, cell: (i) => money(i.total, i.currency) },
          ...(can('academy.billing_manage') ? [{ head: 'Pay', right: true, cell: (i: Invoice) => (i.status === 'pending' && Number(i.total) > 0 ? <PayButton invoice={i} /> : '–') }] : []),
        ]}
        empty="No invoices yet."
      />
    </>
  )
}
