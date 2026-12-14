import { DataList } from '../../components/DataList'
import { Badge, Empty, Loaded, PageHead, Panel } from '../../components/ui'
import { date, money } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { MyCourse, MyPayment, Page } from '../../lib/types'

/** A student's fees: the plan of each course, and everything paid so far. */
export default function MyPaymentsPage() {
  // A student is in a handful of courses; 100 is the most the server sends.
  const query = useApi<Page<MyCourse>>('/learn/courses/?page_size=100')
  return (
    <>
      <PageHead title="My payments" note="Your course fees, and what you have paid. To pay or ask about a fee, contact your academy." />
      <Panel title="Your fee plans" icon="book" className="mb-8">
        <Loaded query={query}>
          {({ results }) =>
            results.length === 0 ? (
              <Empty icon="wallet">You are not in any course yet.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {results.map((c) => (
                  <Plan key={c.id} course={c} />
                ))}
              </ul>
            )
          }
        </Loaded>
      </Panel>
      <h2 className="mb-3 text-lg">Payment history</h2>
      <DataList<MyPayment>
        url="/learn/payments/"
        columns={[
          { head: 'Course', cell: (p) => <span className="font-medium">{p.course}</span> },
          { head: 'Date', cell: (p) => date(p.paid_at) },
          { head: 'Paid by', cell: (p) => p.method_label },
          { head: 'Reference', cell: (p) => p.reference },
          { head: 'Amount', right: true, cell: (p) => <span className="font-semibold tabular-nums">{money(p.amount, p.currency)}</span> },
        ]}
        empty="No payments yet."
      />
    </>
  )
}

function Plan({ course: c }: { course: MyCourse }) {
  const ends = c.recurring ? c.subscription_valid_until : c.access_expires_at
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{c.course}</p>
        <p className="text-ink-2">
          {c.plan}, {Number(c.plan_price) ? `${money(c.plan_price)}${c.recurring ? '' : ', paid once'}` : 'free'}
        </p>
      </div>
      {ends && (
        <p className="text-ink-2 max-sm:order-1 max-sm:w-full">
          {c.recurring ? 'Paid until' : 'Access until'} <span className="font-medium text-ink">{date(ends)}</span>
        </p>
      )}
      <Badge value={c.status} />
    </li>
  )
}
