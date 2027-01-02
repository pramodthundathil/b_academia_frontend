import { Link } from 'react-router'
import { Icon } from '../../components/icons'
import { PanelCards } from '../../components/Panels'
import { Details, Empty, Loaded, PageHead, Panel } from '../../components/ui'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { day, monthName, privateItems } from './options'
import { CheckIn } from './Calendar'
import { Balances } from './parts'
import type { MyHr } from './types'

export default function MyHrPage() {
  return (
    <>
      <PageHead title="My HR" note="Your leave, pay and details.">
        <Link to="/my-hr/expenses?new" className="btn-plain">Claim an expense</Link>
        <Link to="/my-hr/leave?new" className="btn-main">Ask for leave</Link>
      </PageHead>
      <PanelCards />
      <Loaded query={useApi<MyHr>('/my-hr/')}>
        {({ employee: e, private: p, balances, holidays, payslip, to_approve, check_in, shift, celebrations, today }) => (
          <>
            {to_approve > 0 && (
              <Link to="/my-hr/approvals" className="mb-6 flex items-center justify-between gap-4 rounded-xl bg-warn-bg px-5 py-4 font-medium">
                {to_approve} {to_approve === 1 ? 'request waits' : 'requests wait'} for your approval
                <Icon name="next" />
              </Link>
            )}
            {check_in.is_on && <CheckIn now={check_in} shift={shift} />}
            {celebrations.length > 0 && (
              <Panel title="This week" icon="calendar" className="mb-6">
                <ul className="divide-y divide-line">
                  {celebrations.map((c) => (
                    <li key={`${c.name}${c.years}`} className="flex justify-between gap-4 px-5 py-3">
                      <span>{c.name}: {c.years ? `${c.years} ${c.years === 1 ? 'year' : 'years'} here` : 'birthday'}</span>
                      <span className="text-ink-2">{c.day === today ? 'Today' : day(c.day)}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            {balances.length > 0 && <Balances rows={balances} action={<Link to="/my-hr/leave" className="link">My leave</Link>} />}
            <div className="mb-6 grid items-start gap-6 lg:grid-cols-2">
              <Panel title="Latest payslip" icon="wallet" action={<Link to="/my-hr/payslips" className="link">All payslips</Link>}>
                {payslip ? (
                  <Link to={`/my-hr/payslips/${payslip.id}`} className="flex justify-between gap-4 p-5 hover:bg-canvas">
                    <span className="font-medium">{monthName(payslip.month)}</span>
                    <span className="font-medium tabular-nums">{money(payslip.net)}</span>
                  </Link>
                ) : (
                  <Empty icon="wallet">No payslips yet.</Empty>
                )}
              </Panel>
              <Panel title="Next holidays" icon="calendar">
                {holidays.length ? (
                  <ul className="divide-y divide-line">
                    {holidays.map((h) => (
                      <li key={h.id} className="flex justify-between gap-4 px-5 py-3">
                        <span>{h.name}</span>
                        <span className="text-ink-2">{day(h.day)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty icon="calendar">None are set.</Empty>
                )}
              </Panel>
            </div>
            <Panel title="My details" icon="user">
              <div className="p-5">
                <Details items={[['Employee number', e.code], ['Job', [e.job_title, e.department].filter(Boolean).join(', ')], ['Employment', e.type_label], ['Joined', day(e.joined_on)], ['Reports to', e.manager], ...privateItems(p)]} />
                <p className="mt-5 text-ink-2">Something is wrong? <Link to="/my-hr/requests?new" className="link">Ask for a change</Link></p>
              </div>
            </Panel>
          </>
        )}
      </Loaded>
    </>
  )
}
