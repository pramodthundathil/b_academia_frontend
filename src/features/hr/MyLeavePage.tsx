import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { useNew } from '../../lib/hooks'
import { useApi } from '../../lib/query'
import { daysText, span, todayBox } from './options'
import { AddButton, Balances, leaveColumns, LeaveForm, Press, useAsk } from './parts'
import type { LeaveRequest, MyHr } from './types'

export default function MyLeavePage() {
  const [adding, setAdding] = useNew()
  const [ask, asked] = useAsk()
  const mine = useApi<MyHr>('/my-hr/').data
  return (
    <>
      <PageHead title="My leave">
        <AddButton onClick={() => setAdding(true)}>Ask for leave</AddButton>
      </PageHead>
      {!!mine?.balances.length && <Balances rows={mine.balances} />}
      <DataList<LeaveRequest>
        url="/my-hr/leave/"
        columns={[
          ...leaveColumns,
          {
            head: 'Actions',
            right: true,
            cell: (r) =>
              (r.status === 'requested' || (r.status === 'approved' && r.first > todayBox())) && (
                <Press bad about={span(r)} onClick={() => ask({ title: 'Cancel leave?', submit: 'Cancel leave', danger: true, url: `/my-hr/leave/${r.id}/cancel/`, done: 'Leave cancelled', about: <p>{r.type}, {span(r)} ({daysText(r.days)}).</p> })}>Cancel</Press>
              ),
          },
        ]}
        empty="You have not asked for leave yet."
      />
      {asked}
      {adding && <LeaveForm onClose={() => setAdding(false)} />}
    </>
  )
}
