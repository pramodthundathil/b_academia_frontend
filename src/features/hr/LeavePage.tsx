import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { namedChoice } from '../../lib/choices'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import { employeeChoice } from './options'
import { AddButton, LeaveActions, leaveColumns, LeaveForm, Person, useAsk } from './parts'
import type { LeaveRequest } from './types'

export default function LeavePage() {
  const can = useCan()
  const [adding, setAdding] = useNew()
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="Leave" note="Requests from your staff and trainers.">
        {can('staff_leave.decide') && <AddButton onClick={() => setAdding(true)}>Enter leave</AddButton>}
      </PageHead>
      <DataList<LeaveRequest>
        url="/hr/leave/"
        search="Search name"
        kpis={[
          { show: 'waiting', label: 'To decide', icon: 'clock', tone: 'warn' },
          { show: 'today', label: 'On leave today', icon: 'calendar' },
          { show: 'upcoming', label: 'Coming up', icon: 'next' },
          { show: 'declined', label: 'Declined', icon: 'close' },
        ]}
        pickers={[
          { name: 'employee', label: 'Employee', source: '/hr/employees/', option: employeeChoice },
          { name: 'type', label: 'Leave', source: '/hr/leave-types/', option: namedChoice },
        ]}
        columns={[
          { head: 'Employee', cell: (r) => <Person name={r.employee} id={r.employee_id} /> },
          ...leaveColumns,
          { head: 'Actions', right: true, cell: (r) => <LeaveActions row={r} ask={ask} /> },
        ]}
        empty="No leave yet."
      />
      {asked}
      {adding && can('staff_leave.decide') && <LeaveForm forHr onClose={() => setAdding(false)} />}
    </>
  )
}
