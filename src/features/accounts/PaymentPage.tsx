import { Link, useParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { Badge, Crumb, Details, Loaded, PageHead, Panel } from '../../components/ui'
import { money, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { day } from '../hr/options'
import { Files, Press, Steps, useAsk } from '../hr/parts'
import type { PayslipRow } from '../hr/types'
import { EntryCard } from './EntryPage'
import { TONE } from './parts'
import { FROM, PaymentActions } from './PaymentsPage'
import type { PaymentDetail } from './types'

/** Everything Accounts needs to know about one payment, without opening HR. */
export default function PaymentPage() {
  const { id } = useParams()
  const can = useCan()
  const [ask, asked] = useAsk()
  return (
    <Loaded query={useApi<PaymentDetail>(`/accounts/payouts/${id}/`)}>
      {(p) => {
        const [to, permission] = FROM[p.kind]
        const amounts = p.facts.filter((f) => f.kind === 'amount')
        const words = p.facts.filter((f) => f.kind !== 'amount')
        // Only what adds up to the payment is shown as a sum.
        const isSum = p.kind === 'salary' || p.kind === 'settlement'
        return (
          <>
            <div>
              <Crumb to="/accounts/payments">Payments to make</Crumb>
              <PageHead title={<span className="flex flex-wrap items-center gap-4">{p.payee} <Badge value={TONE[p.status] ?? p.status}>{p.status_label}</Badge></span>} note={`${p.kind_label}. ${p.about}`}>
                <button type="button" className="btn-plain" onClick={() => window.print()}>Print</button>
              </PageHead>
            </div>
            <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
              <div className="space-y-6">
                <article className="paper card space-y-5 p-5 sm:p-6">
                  <div className="flex flex-wrap justify-between gap-3"><h2 className="text-lg">Payment to {p.payee}</h2><p className="font-display text-xl font-semibold tabular-nums">{money(p.amount)}</p></div>
                  <Details items={[
                    ['For', `${p.kind_label}. ${p.about}`],
                    ...words.map((f): [string, string] => [f.label, f.kind === 'day' ? day(f.value) : f.value]),
                    ...(isSum ? [] : amounts.map((f): [string, string] => [f.label, money(f.value)])),
                    ['Asked by', `${p.asked_by}, ${when(p.created_at)}`],
                    ...(p.status === 'paid' ? [['Paid on', day(p.paid_on)], ['Paid from', p.paid_from], ['Reference', p.reference], ['Recorded by', p.paid_by]] as [string, string][] : []),
                    ...(p.decision_note ? [['Note', p.decision_note] as [string, string]] : []),
                  ]} />
                  {isSum && amounts.length > 0 && (
                    <dl className="space-y-2 border-t border-line pt-4">
                      {amounts.map((f, n) => <div key={n} className="flex justify-between gap-4"><dt className="text-ink-2">{f.label}</dt><dd className="tabular-nums">{money(f.value)}</dd></div>)}
                      <div className="flex justify-between gap-4 border-t border-line pt-2 font-medium"><dt>To pay</dt><dd className="tabular-nums">{money(p.amount)}</dd></div>
                    </dl>
                  )}
                </article>
                <section className="space-y-4">
                  <h2 className="text-lg">In the books</h2>
                  {p.entries.length ? p.entries.map((e) => <EntryCard key={e.id} of={e} />) : <p className="card p-5 text-ink-2">Nothing is posted yet. It is posted when the payment is recorded.</p>}
                </section>
                {p.kind === 'salary' && can('payroll.view') && (
                  <section className="space-y-4">
                    <h2 className="text-lg">Who is paid</h2>
                    <DataList<PayslipRow>
                      url="/hr/payslips/"
                      fixed={{ payroll: p.source_id }}
                      columns={[
                        { head: 'Employee', cell: (s) => <Link to={`/hr/payslips/${s.id}`} className="link">{s.name}</Link> },
                        { head: 'Pay', right: true, cell: (s) => money(s.gross) },
                        { head: 'Deductions', right: true, cell: (s) => money(s.deductions) },
                        { head: 'To pay', right: true, cell: (s) => <span className="font-medium">{money(s.net)}</span> },
                      ]}
                      empty="No payslips."
                    />
                  </section>
                )}
              </div>
              <div className="space-y-6">
                <Panel title="What to do" icon="check">
                  <div className="space-y-3 p-5">
                    <p className="text-ink-2">{{ waiting: 'It waits for approval.', approved: 'It is approved. Send the money, then record it here.', paid: 'It is paid. Nothing more to do.', declined: 'Accounts declined it.', cancelled: 'It was taken back.' }[p.status]}</p>
                    <PaymentActions of={p} ask={ask} page />
                    {p.can.ask_again && <p><Press onClick={() => ask({ title: 'Send it again?', submit: 'Send again', url: `/accounts/payouts/${p.id}/again/`, done: 'Sent for approval', about: <p>{p.payee}: {money(p.amount)}.</p> })}>Send for approval again</Press></p>}
                    {p.can.take_back && <p><Press bad onClick={() => ask({ title: 'Take it back?', submit: 'Take back', danger: true, url: `/accounts/payouts/${p.id}/take-back/`, done: 'Taken back', about: <p>{p.payee}: {money(p.amount)}.</p> })}>Take it back</Press></p>}
                    {permission.split('|').some(can) && <p><Link to={to.endsWith('/') ? `${to}${p.source_id}${p.kind === 'gratuity' ? '?tab=gratuity' : ''}` : to} className="link">{p.kind === 'vendor' ? 'Open the bill' : 'Open in HR'}</Link></p>}
                  </div>
                </Panel>
                {p.approval && <Panel title="Approval" icon="clock"><div className="px-5 pt-2 pb-5"><Steps of={p.approval} /></div></Panel>}
                {(p.kind === 'claim' || p.kind === 'vendor') && <Panel title="Bills and proof" icon="file"><div className="p-5"><Files rows={p.receipts} none="No file attached." /></div></Panel>}
              </div>
            </div>
            {asked}
          </>
        )
      }}
    </Loaded>
  )
}
