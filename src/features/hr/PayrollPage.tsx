import { Link, useNavigate } from 'react-router'
import { DataList } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import { day, likelyMonth, monthName, recentMonths } from './options'
import { AddButton } from './parts'
import type { Payroll } from './types'

export default function PayrollPage() {
  const can = useCan()
  const go = useNavigate()
  const [starting, setStarting] = useNew()
  return (
    <>
      <PageHead title="Payroll" note="Start a month, check the figures, approve them, pay, then mark it as paid.">
        {can('payroll.run') && <AddButton onClick={() => setStarting(true)}>Start payroll</AddButton>}
      </PageHead>
      <DataList<Payroll>
        url="/hr/payroll/"
        columns={[
          { head: 'Month', cell: (p) => <Link to={`/hr/payroll/${p.id}`} className="link">{monthName(p.month)}</Link> },
          { head: 'People', right: true, cell: (p) => p.people },
          { head: 'Net pay', right: true, cell: (p) => <span className="font-medium">{money(p.net ?? 0)}</span> },
          { head: 'Status', cell: (p) => <><Badge value={p.status} />{p.paid_on && <p className="mt-1 text-xs text-ink-2">{day(p.paid_on)}</p>}</> },
          { head: 'Approved by', cell: (p) => p.approved_by || '–' },
        ]}
        empty="No payroll yet. Set the salary of each employee first."
      />
      {starting && can('payroll.run') && (
        <FormModal<{ month: string }>
          title="Start payroll"
          submit="Work out the pay"
          onClose={() => setStarting(false)}
          values={{ month: likelyMonth() }}
          fields={[{ name: 'month', label: 'Month', type: 'select', required: true, options: recentMonths() }]}
          onSubmit={async ({ month }) => {
            const made = await api.post<Payroll>('/hr/payroll/', { month: `${month}-01` })
            await saved('Payroll started')
            void go(`/hr/payroll/${made.id}`)
          }}
        >
          <p className="text-ink-2">It uses the salaries, unpaid leave, absences and approved expense claims of that month. Nobody sees it until you approve it.</p>
        </FormModal>
      )}
    </>
  )
}
