import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Loaded, PageHead, Panel } from '../../components/ui'
import { FormModal } from '../../components/Form'
import { api } from '../../lib/api'
import { download } from '../../lib/download'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { day, monthName } from './options'
import type { Ask } from './parts'
import { Actions, PayoutActions, useAsk } from './parts'
import { Sums } from './Sums'
import type { Payout, PayrollRun, PayslipRow } from './types'

export default function PayrollRunPage() {
  const { id } = useParams()
  const url = `/hr/payroll/${id}`
  const can = useCan()
  const go = useNavigate()
  const [ask, asked] = useAsk()
  const [deleting, setDeleting] = useState(false)
  const query = useApi<PayrollRun>(`${url}/`)
  return (
    <Loaded query={query}>
      {(p) => {
        const month = monthName(p.month)
        return (
          <>
            <Crumb to="/hr/payroll">Payroll</Crumb>
            <PageHead
              title={<span className="flex flex-wrap items-center gap-4">{month} <Badge value={p.status} /></span>}
              note={p.status === 'draft' ? 'Only HR sees these figures until they are approved.' : p.status === 'approved' ? `Approved by ${p.approved_by}. Everyone can see their payslip.` : `Paid on ${day(p.paid_on)}, ${[p.method_label, p.reference].filter(Boolean).join(', ')}`}
            >
              {can('payroll.pay') && (
                <button type="button" className="btn-plain" onClick={() => void act(() => download(`${url}/register/`), 'Register downloaded')}>
                  Download register
                </button>
              )}
              {p.status === 'draft' && can('payroll.run') && (
                <>
                  <button type="button" className="btn-plain" onClick={() => setDeleting(true)}>Delete draft</button>
                  <button type="button" className="btn-plain" onClick={() => act(() => api.post(`${url}/recalculate/`), 'Worked out again')}>Work out again</button>
                  <button
                    type="button"
                    className="btn-main"
                    onClick={() =>
                      ask({
                        title: `Approve ${month}?`, submit: 'Approve', url: `${url}/approve/`, done: 'Payroll approved',
                        about: <p>{p.people} people get {money(p.totals.net)}. They are told and can see their payslip. It also goes to Accounts, who approve the payment and pay it. Leave, attendance and salaries of this month can then no longer change.</p>,
                      })
                    }
                  >
                    Approve
                  </button>
                </>
              )}
              {p.status === 'approved' && (
                <>
                  {can('payroll.run') && (
                    <button type="button" className="btn-plain" onClick={() => ask({ title: `Reopen ${month}?`, submit: 'Reopen', danger: true, url: `${url}/reopen/`, done: 'Payroll reopened', fields: [{ name: 'note', label: 'Reason', required: true }], about: <p>It becomes a draft again and nobody can see their payslip until you approve it. It is also taken back from Accounts.</p> })}>
                      Reopen
                    </button>
                  )}
                </>
              )}
            </PageHead>

            {p.status === 'approved' && p.payout && <WithAccounts of={p.payout} month={month} ask={ask} />}

            {p.status === 'draft' && p.without_salary > 0 && (
              <Notice>
                {p.without_salary} {p.without_salary === 1 ? 'person has' : 'people have'} no salary for this month, so they are not in it.{' '}
                {can('staff.view') && <Link to="/hr/employees?show=no_salary" className="link">See who</Link>}
              </Notice>
            )}
            {p.status === 'draft' && p.to_check > 0 && (
              <Notice>{p.to_check} {p.to_check === 1 ? 'payslip has' : 'payslips have'} something to check. <Link to="?show=check" className="link">Show {p.to_check === 1 ? 'it' : 'them'}</Link></Notice>
            )}

            <Totals of={p} />

            <DataList<PayslipRow>
              url="/hr/payslips/"
              fixed={{ payroll: p.id }}
              search="Search name or number"
              filters={[{ name: 'show', label: 'Show', options: [{ value: 'check', label: 'To check' }, { value: 'unpaid', label: 'With unpaid days' }] }]}
              columns={[
                {
                  head: 'Employee', sort: 'name',
                  cell: (s) => (
                    <>
                      <Link to={`/hr/payslips/${s.id}`} className="link">{s.name}</Link>
                      <p className="text-xs text-ink-2">{[s.code, s.job_title].filter(Boolean).join(' · ')}</p>
                      {s.warnings?.map((w) => <p key={w} className="mt-1 text-xs font-medium text-warn">{w}</p>)}
                    </>
                  ),
                },
                { head: 'Days paid', right: true, cell: (s) => `${s.paid_days} of ${s.month_days}` },
                { head: 'Gross', sort: 'gross', right: true, cell: (s) => money(s.gross) },
                { head: 'Deductions', right: true, cell: (s) => money(s.deductions) },
                { head: 'Claims', right: true, cell: (s) => (Number(s.reimbursed) ? money(s.reimbursed) : '–') },
                { head: 'Net pay', sort: 'net', right: true, cell: (s) => <span className="font-medium">{money(s.net)}</span> },
              ]}
              empty="No payslips."
            />
            {asked}
            {deleting && (
              <FormModal
                title={`Delete the draft of ${month}?`}
                submit="Delete draft"
                danger
                fields={[]}
                onClose={() => setDeleting(false)}
                onSubmit={async () => {
                  await api.delete(`${url}/`)
                  // Leave first: this page would look for what is gone.
                  await go('/hr/payroll')
                  await saved('Draft deleted')
                }}
              >
                <p>Lines you added by hand are lost. Salaries, leave and claims stay.</p>
              </FormModal>
            )}
          </>
        )
      }}
    </Loaded>
  )
}

/** What happens to the money after HR has approved. */
function WithAccounts({ of: p, month, ask }: { of: Payout; month: string; ask: (a: Ask) => void }) {
  const can = useCan()
  return (
    <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 ${p.status === 'declined' ? 'bg-bad-bg' : 'bg-lilac/60'}`}>
      <div>
        <p className="font-medium">{p.status === 'waiting' ? 'Waiting for Accounts to approve the payment' : p.status === 'approved' ? 'Accounts approved the payment. They pay it next.' : 'Accounts did not approve the payment'}</p>
        <p className="text-ink-2">{[money(p.amount), p.status === 'waiting' && `with ${p.waiting_for}`, p.note].filter(Boolean).join(', ')}</p>
      </div>
      <Actions>
        <PayoutActions of={p} name={month} ask={ask} />
        {can('payout.view') && <Link to="/accounts/payments" className="link">Open in Accounts</Link>}
      </Actions>
    </div>
  )
}

const Notice = ({ children }: { children: ReactNode }) => <p className="mb-4 rounded-xl bg-warn-bg px-4 py-3">{children}</p>

function Totals({ of: p }: { of: PayrollRun }) {
  const t = p.totals
  return (
    <div className="mb-6 grid items-start gap-4 lg:grid-cols-3">
      <Panel title="To the staff" icon="users"><Sums rows={[['Gross pay', t.gross], ['Deductions', -t.deductions], ['Expense claims', t.reimbursed]]} total={['Net pay', t.net]} /></Panel>
      <Panel title="To the government" icon="shield"><Sums rows={[['PF, both shares', t.pf_total], ['ESI, both shares', t.esi_total], ['Income tax (TDS)', t.tds], ['Professional tax', t.pt]]} total={['Together', Number(t.pf_total) + Number(t.esi_total) + Number(t.tds) + Number(t.pt)]} /></Panel>
      <Panel title="Cost to the academy" icon="chart"><Sums rows={[['Gross pay', t.gross], ['PF, academy’s share', t.pf_cost], ['ESI, academy’s share', t.esi_employer]]} total={['Cost of salaries', t.cost]} /></Panel>
    </div>
  )
}
