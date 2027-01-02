import { useParams } from 'react-router'
import { Crumb, Loaded, PageHead, Panel } from '../../components/ui'
import { useList } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { EmployeePerformance } from '../../lib/types'
import { Bars } from './parts'
import { Numbers, PeriodPicker, Ranks, Trend, usePeriod } from './performance'
import { PerformanceLists } from './PerformanceLists'

export default function EmployeePage() {
  const { id = '' } = useParams()
  return <Employee key={id} id={id} />
}

/** One person's calls and conversions. `me` is whoever is signed in. */
export function Employee({ id }: { id: string }) {
  const all = useCan()('lead.view_all')
  const { query, ...days } = usePeriod()
  const report = useList<EmployeePerformance>(`/crm/performance/${id}/?${query}`)
  const list = (items: string) => `?${query}&${items}#list`
  return (
    <>
      {all && <Crumb to={`/crm/performance?${query}`}>Performance</Crumb>}
      <Loaded query={report}>{(r) => <PageHead title={all ? r.name : 'My performance'} note={r.role} />}</Loaded>
      <PeriodPicker {...days} />
      {report.data && (
        <>
          <div className={`transition-opacity ${report.isOld ? 'opacity-60' : ''}`}>
            <Numbers numbers={report.data.numbers} to={list} />
            <Ranks title={all ? 'Their rank' : 'Your rank'} people={report.data.people} ranks={report.data.ranks} to={(r) => (all ? `/crm/performance?${query}&by=${r.value}` : list(r.items))} />
            <Trend unit={report.data.unit} trend={report.data.trend} />
            <div className="mb-6 grid items-start gap-6 xl:grid-cols-2">
              <Panel title="Call status" icon="phone">
                <Bars rows={report.data.call_statuses.map((s) => ({ key: s.status, name: s.name, value: s.calls, to: list(`list=calls&status=${s.status}`) }))} />
              </Panel>
              <Panel title={all ? 'Their leads now, by stage' : 'Your leads now, by stage'} icon="layers">
                <Bars rows={report.data.stages.map((s) => ({ key: s.id, name: s.name, value: s.leads, to: `/crm/leads?stage=${s.id}&assigned_to=${report.data!.id}` }))} />
              </Panel>
            </div>
          </div>
          <PerformanceLists person={report.data.id} period={days.period} query={query} />
        </>
      )}
    </>
  )
}
