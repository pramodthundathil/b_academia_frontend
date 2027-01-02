import { Link } from 'react-router'
import { PanelCards } from '../../components/Panels'
import { Badge, Empty, Loaded, PageHead, Panel } from '../../components/ui'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import { Bars } from '../crm/parts'
import { monthName } from './options'
import { NumberCard } from './parts'
import type { HrDashboard } from './types'

export default function HrDashboardPage() {
  const me = useMe()
  const query = useApi<HrDashboard>('/hr/dashboard/')
  return (
    <>
      <PageHead title="HR" note={`Staff, leave and pay at ${me.academy.name}.`} />
      <PanelCards />
      <Loaded query={query}>
        {({ numbers: n, departments, payroll }) => (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {!!n.to_approve && <NumberCard to="/hr/approvals" icon="check" value={n.to_approve} label="Waiting for your approval" tone="warn" />}
              {n.working !== undefined && <NumberCard to="/hr/employees?show=working" icon="badge" value={n.working} label="People working here" />}
              {n.on_leave !== undefined && <NumberCard to="/hr/leave?show=today" icon="calendar" value={n.on_leave} label="On leave today" />}
              {n.leave_waiting !== undefined && <NumberCard to="/hr/leave?show=waiting" icon="clock" value={n.leave_waiting} label="Leave requests to decide" tone={n.leave_waiting ? 'warn' : undefined} />}
              {n.claims_waiting !== undefined && <NumberCard to="/hr/expenses?show=waiting" icon="card" value={n.claims_waiting} label="Expense claims to decide" tone={n.claims_waiting ? 'warn' : undefined} />}
              {n.claims_to_pay !== undefined && <NumberCard to="/hr/expenses?show=to_pay" icon="wallet" value={n.claims_to_pay} label="Expense claims to pay" />}
              {n.no_salary !== undefined && <NumberCard to="/hr/employees?show=no_salary" icon="alert" value={n.no_salary} label="Without a salary set" tone={n.no_salary ? 'warn' : undefined} />}
              {n.documents_ending !== undefined && <NumberCard to="/hr/documents?ordering=expires" icon="folder" value={n.documents_ending} label="Documents expired or expiring in 30 days" tone={n.documents_ending ? 'bad' : undefined} />}
              {n.contract_ending !== undefined && <NumberCard to="/hr/employees?show=contract_ending" icon="file" value={n.contract_ending} label="Contracts ending in 30 days or ended" tone={n.contract_ending ? 'warn' : undefined} />}
              {!!n.probation_ending && <NumberCard to="/hr/employees?show=probation_ending" icon="clock" value={n.probation_ending} label="Probation ending in 30 days or ended" tone="warn" />}
              {!!n.requests_waiting && <NumberCard to="/hr/requests?show=waiting" icon="inbox" value={n.requests_waiting} label="Other requests waiting" tone="warn" />}
              {!!n.loans_to_give && <NumberCard to="/hr/loans?show=to_give" icon="wallet" value={n.loans_to_give} label="Loans to be given" tone="warn" />}
              {!!n.tasks_open && <NumberCard to="/hr/tasks" icon="check" value={n.tasks_open} label="Joining and leaving tasks left" />}
              {!!n.feedback_open && <NumberCard to="/hr/feedback?show=open" icon="chat" value={n.feedback_open} label="Complaints and ideas to answer" tone="warn" />}
              {n.joined !== undefined && <NumberCard to="/hr/employees?ordering=-joined" icon="plus" value={n.joined} label="Joined this month" />}
            </div>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              {payroll !== undefined && (
                <Panel title="Latest payroll" icon="wallet" action={<Link to="/hr/payroll" className="link">All payrolls</Link>}>
                  {payroll ? (
                    <Link to={`/hr/payroll/${payroll.id}`} className="flex flex-wrap items-center justify-between gap-3 p-5 hover:bg-canvas">
                      <span>
                        <span className="block font-medium">{monthName(payroll.month)}</span>
                        <span className="text-ink-2">{payroll.people} people, {money(payroll.net ?? 0)}</span>
                      </span>
                      <Badge value={payroll.status} />
                    </Link>
                  ) : (
                    <Empty icon="wallet">No payroll yet. Set salaries first, then start one.</Empty>
                  )}
                </Panel>
              )}
              {departments && (
                <Panel title="People by department" icon="layers">
                  {departments.length ? <Bars rows={departments.map((d) => ({ key: d.id ?? '', name: d.name, value: d.people, to: d.id ? `/hr/employees?show=working&department=${d.id}` : '/hr/employees?show=working' }))} /> : <Empty>Nobody yet.</Empty>}
                </Panel>
              )}
            </div>
          </div>
        )}
      </Loaded>
    </>
  )
}
