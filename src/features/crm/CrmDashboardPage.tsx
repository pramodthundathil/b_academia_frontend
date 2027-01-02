import { Link } from 'react-router'
import type { IconName } from '../../components/icons'
import { PanelCards } from '../../components/Panels'
import { Empty, Loaded, PageHead, Panel, Tile } from '../../components/ui'
import { useApi } from '../../lib/query'
import { useCan, useMe } from '../../lib/session'
import type { CrmDashboard } from '../../lib/types'
import { Bars } from './parts'

export default function CrmDashboardPage() {
  const me = useMe()
  const all = useCan()('lead.view_all')
  const query = useApi<CrmDashboard>('/crm/dashboard/')
  return (
    <>
      <PageHead title="CRM" note={all ? `Leads and calls at ${me.academy.name}.` : 'Your leads and calls.'} />
      <PanelCards />
      <Loaded query={query}>
        {({ numbers: n, stages, sources }) => (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Stat to="/crm/follow-ups?show=overdue" icon="alert" value={n.overdue} label="Overdue follow-ups" bad={n.overdue > 0} />
              <Stat to="/crm/follow-ups?show=today" icon="calendar" value={n.today} label="Follow-ups today" />
              <Stat to="/crm/calls?show=today" icon="phone" value={n.calls_today} label="Calls today" />
              <Stat to="/crm/leads?ordering=-added" icon="plus" value={n.new_today} label="New leads today" />
              <Stat to="/crm/leads?show=open" icon="folder" value={n.open} label="Open leads" />
              {all && <Stat to="/crm/leads?show=unassigned" icon="user" value={n.unassigned} label="Leads with nobody" />}
              <Stat to="/crm/leads?show=won" icon="award" value={n.joined_30_days} label="Joined in 30 days" />
            </div>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Panel title="Leads by stage" icon="layers">
                <Bars rows={stages.map((s) => ({ key: s.id, name: s.name, value: s.leads, to: `/crm/leads?stage=${s.id}` }))} />
              </Panel>
              <Panel title="Where leads came from, last 30 days" icon="link">
                {sources.length ? <Bars rows={sources.map((s) => ({ key: s.source, name: s.name, value: s.leads, to: `/crm/leads?source=${s.source}` }))} /> : <Empty>No new leads in the last 30 days.</Empty>}
              </Panel>
            </div>
          </div>
        )}
      </Loaded>
    </>
  )
}

function Stat({ to, icon, value, label, bad }: { to: string; icon: IconName; value: number; label: string; bad?: boolean }) {
  return (
    <Link to={to} className="card-link flex flex-col gap-4">
      <Tile icon={icon} className={`size-11 ${bad ? 'bg-bad-bg text-bad' : 'bg-lilac text-link'}`} />
      <span>
        <span className="block font-display text-2xl font-semibold tabular-nums">{value}</span>
        <span className="text-ink-2">{label}</span>
      </span>
    </Link>
  )
}
