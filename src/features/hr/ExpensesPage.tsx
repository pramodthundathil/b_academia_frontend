import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { namedChoice } from '../../lib/choices'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import { employeeChoice } from './options'
import { AddButton, ClaimActions, claimColumns, ClaimForm, Person, useAsk } from './parts'
import type { Claim } from './types'

export default function ExpensesPage() {
  const can = useCan()
  const [adding, setAdding] = useNew()
  const [ask, asked] = useAsk()
  return (
    <>
      <PageHead title="Expense claims" note="Money your staff spent for the academy.">
        {can('expense.decide') && <AddButton onClick={() => setAdding(true)}>Enter a claim</AddButton>}
      </PageHead>
      <DataList<Claim>
        url="/hr/expenses/"
        search="Search name or what for"
        kpis={[
          { show: 'waiting', label: 'To decide', icon: 'clock', tone: 'warn' },
          { show: 'to_pay', label: 'To be paid', icon: 'wallet' },
          { show: 'paid', label: 'Paid', icon: 'check', tone: 'ok' },
          { show: 'declined', label: 'Declined', icon: 'close' },
        ]}
        pickers={[
          { name: 'employee', label: 'Employee', source: '/hr/employees/', option: employeeChoice },
          { name: 'category', label: 'Kind', source: '/hr/expense-categories/', option: namedChoice },
        ]}
        columns={[
          { head: 'Employee', cell: (c) => <Person name={c.employee} id={c.employee_id} /> },
          ...claimColumns,
          { head: 'Actions', right: true, cell: (c) => <ClaimActions row={c} ask={ask} /> },
        ]}
        empty="No claims yet."
      />
      {asked}
      {adding && can('expense.decide') && <ClaimForm forHr onClose={() => setAdding(false)} />}
    </>
  )
}
