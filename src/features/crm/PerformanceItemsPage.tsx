import { Crumb, PageHead } from '../../components/ui'
import { PeriodPicker, usePeriod } from './performance'
import { PerformanceLists } from './PerformanceLists'

/** What the numbers of the whole team count. */
export default function PerformanceItemsPage() {
  const { query, ...days } = usePeriod()
  return (
    <>
      <Crumb to={`/crm/performance?${query}`}>Performance</Crumb>
      <PageHead title="Team activity" note="What the numbers on the performance page count." />
      <PeriodPicker {...days} />
      <PerformanceLists period={days.period} query={query} />
    </>
  )
}
