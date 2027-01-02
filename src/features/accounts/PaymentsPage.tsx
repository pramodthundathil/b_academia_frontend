import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Badge, PageHead } from '../../components/ui'
import { money, when } from '../../lib/format'
import { useCan } from '../../lib/session'
import { day, METHODS, todayBox } from '../hr/options'
import type { Ask } from '../hr/parts'
import { Actions, Press, Steps, useAsk, WHY } from '../hr/parts'
import type { Column } from '../../components/DataList'
import { ledgerChoice, MONEY_LEDGERS, TONE } from './parts'
import type { Payment } from './types'

const KIND = [{ value: 'salary', label: 'Salaries' }, { value: 'claim', label: 'Expense claims' }, { value: 'loan', label: 'Advances and loans' }, { value: 'settlement', label: 'Final settlements' }, { value: 'gratuity', label: 'Gratuity' }, { value: 'vendor', label: 'Vendor bills' }]
/** Where HR keeps what each payment is for, and who may open it. */
export const FROM: Record<Payment['kind'], [string, string]> = { salary: ['/hr/payroll/', 'payroll.view'], settlement: ['/hr/leaving/', 'payroll.pay'], gratuity: ['/hr/employees/', 'salary.view'], claim: ['/hr/expenses', 'expense.view'], loan: ['/hr/loans', 'loan.view'], vendor: ['/accounts/bills/', 'bill.manage|books.view'] }

/** The payments of one vendor. */
export const PAID_COLUMNS: Column<Payment>[] = [
  { head: 'For', cell: (p) => <Link to={`/accounts/payments/${p.id}`} className="link">{p.about}</Link> },
  { head: 'Paid', sort: 'paid', cell: (p) => <><p>{day(p.paid_on)}</p><p className="text-xs text-ink-2">{[p.paid_from, p.reference].filter(Boolean).join(', ')}</p></> },
  { head: 'Amount', sort: 'amount', right: true, cell: (p) => <span className="font-medium">{money(p.amount)}</span> },
  { head: 'Status', cell: (p) => <Badge value={TONE[p.status] ?? p.status}>{p.status_label}</Badge> },
]

/** What HR asks for. Accounts approves it first and pays it after. */
export default function PaymentsPage() {
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="Payments to make" note="Salaries, claims, loans and vendor bills that wait for approval or for the money. Approve each one here, send the money from your bank, then record it." />
      <DataList<Payment>
        url="/accounts/payouts/"
        search="Search name or reference"
        kpis={[
          { show: 'waiting', label: 'To approve', icon: 'clock', tone: 'warn' },
          { show: 'approved', label: 'To pay', icon: 'wallet', tone: 'warn' },
          { show: 'paid', label: 'Paid', icon: 'check', tone: 'ok' },
          { show: 'declined', label: 'Declined', icon: 'close' },
        ]}
        filters={[{ name: 'kind', label: 'For', options: KIND }]}
        columns={[
          {
            head: 'For',
            cell: (p) => (
                <>
                  <Link to={`/accounts/payments/${p.id}`} className="link">{p.payee}</Link>
                  <p className="text-xs text-ink-2">{p.kind_label}. {p.about}</p>
                </>
            ),
          },
          { head: 'Asked', sort: 'asked', cell: (p) => <><p>{when(p.created_at)}</p><p className="text-xs text-ink-2">{p.asked_by}</p></> },
          { head: 'Amount', sort: 'amount', right: true, cell: (p) => <span className="font-medium">{money(p.amount)}</span> },
          {
            head: 'Status',
            cell: (p) => (
              <>
                <Badge value={TONE[p.status] ?? p.status}>{p.status_label}</Badge>
                {p.status === 'paid' && <p className="mt-1 text-xs text-ink-2">{[day(p.paid_on), p.paid_from, p.reference].filter(Boolean).join(', ')}</p>}
                {p.status === 'declined' && p.decision_note && <p className="mt-1 text-xs text-ink-2">{p.decision_note}</p>}
                {p.status !== 'declined' && <Steps of={p.approval} />}
              </>
            ),
          },
          { head: 'Actions', right: true, cell: (p) => <PaymentActions of={p} ask={ask} /> },
        ]}
        empty="Nothing has to be paid."
      />
      {asked}
    </>
  )
}

export function PaymentActions({ of: p, ask, page }: { of: Payment; ask: (a: Ask) => void; /** On its own page there is nothing to open. */ page?: boolean }) {
  const can = useCan()
  const url = `/accounts/payouts/${p.id}`
  const about = <p>{p.payee}: {money(p.amount)}. {p.about}</p>
  const trail = p.approval
  // One's own may still be decided when nobody else can. The server knows.
  const decides = p.status === 'waiting' && trail && (trail.can_act || (trail.is_own && can('payout.approve')))
  return (
    <Actions>
      {!page && <Link to={`/accounts/payments/${p.id}`} className="link" aria-label={`Details: ${p.payee}`}>Details</Link>}
      {decides && (
        <>
          <Press about={p.payee} onClick={() => ask({ title: 'Approve this payment?', submit: 'Approve', url: `/my-hr/approvals/${trail.id}/approve/`, done: 'Payment approved', about, fields: [{ name: 'note', label: 'Note' }] })}>Approve</Press>
          <Press bad about={p.payee} onClick={() => ask({ title: 'Decline this payment?', submit: 'Decline', danger: true, url: `/my-hr/approvals/${trail.id}/decline/`, done: 'Payment declined', about, fields: [WHY] })}>Decline</Press>
        </>
      )}
      {p.status === 'approved' && can('payout.pay') && (
        <Press
          about={p.payee}
          onClick={() =>
            ask({
              title: 'Record the payment', submit: 'Mark as paid', url: `${url}/pay/`, done: 'Payment recorded', values: { paid_on: todayBox(), method: 'bank' },
              about: <>{about}<p className="mt-2 text-ink-2">Send the money first: this only records it, and it cannot be changed after.</p></>,
              fields: [
                { name: 'paid_on', label: 'Paid on', type: 'date', required: true },
                { name: 'method', label: 'How', type: 'select', required: true, options: METHODS },
                { name: 'ledger', label: 'Paid from', type: 'picker', required: true, source: MONEY_LEDGERS, option: ledgerChoice },
                { name: 'reference', label: 'Reference', help: 'Such as the bank’s UTR number.' },
              ],
            })
          }
        >
          Mark as paid
        </Press>
      )}
      {p.status === 'approved' && can('payout.approve') && <Press bad about={p.payee} onClick={() => ask({ title: 'Take the approval back?', submit: 'Decline', danger: true, url: `${url}/let-go/`, done: 'Payment declined', about, fields: [WHY] })}>Decline</Press>}
    </Actions>
  )
}
