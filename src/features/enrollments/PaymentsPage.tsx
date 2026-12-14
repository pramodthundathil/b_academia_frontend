import { DataList } from '../../components/DataList'
import { Badge, PageHead, Who } from '../../components/ui'
import { date, money } from '../../lib/format'
import type { Payment } from '../../lib/types'

export default function PaymentsPage() {
  return (
    <>
      <PageHead title="Payments" note="Fees students have paid to your academy." />
      <DataList<Payment>
        url="/payments/"
        search="Search student, course or reference"
        filters={[
          {
            name: 'method',
            label: 'Paid by',
            options: [
              { value: 'razorpay', label: 'Razorpay' },
              { value: 'cash', label: 'Cash' },
              { value: 'upi', label: 'UPI' },
              { value: 'card', label: 'Card' },
              { value: 'bank', label: 'Bank transfer' },
            ],
          },
        ]}
        columns={[
          {
            head: 'Student',
            cell: (p) => <Who name={p.student} to={`/enrollments/${p.enrollment_id}`} note={p.subject ? `${p.course} · ${p.subject}` : p.course} />,
          },
          { head: 'Date', sort: 'paid', cell: (p) => date(p.paid_at) },
          { head: 'Paid by', cell: (p) => <Badge value="none">{p.method_label}</Badge> },
          { head: 'Reference', cell: (p) => p.reference },
          { head: 'Amount', sort: 'amount', right: true, cell: (p) => <span className="font-semibold tabular-nums">{money(p.amount, p.currency)}</span> },
        ]}
        empty="No payments yet. They appear here when you enrol students on a paid plan."
      />
    </>
  )
}
