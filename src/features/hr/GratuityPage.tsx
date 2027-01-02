import { DataList } from '../../components/DataList'
import { Badge, PageHead } from '../../components/ui'
import { money } from '../../lib/format'
import { day } from './options'
import { PayoutNote, Person } from './parts'
import type { Gratuity } from './types'

export default function GratuityPage() {
  return (
    <>
      <PageHead title="Gratuity" note="What each person would get if they left today: 15 days of wages (of a 26-day month) for every year." />
      <DataList<Gratuity>
        url="/hr/gratuity/"
        search="Search name or number"
        filters={[{ name: 'show', label: 'People', options: [{ value: 'working', label: 'Working here' }, { value: 'left', label: 'Left' }] }]}
        columns={[
          { head: 'Employee', sort: 'name', cell: (g) => <Person name={g.name} id={g.id} note={`${g.code} · ${g.type_label}`} /> },
          { head: 'Joined', sort: 'joined', cell: (g) => <><p>{day(g.joined_on)}</p>{g.left_on && <p className="text-xs text-ink-2">Left {day(g.left_on)}</p>}</> },
          { head: 'Monthly wages', right: true, cell: (g) => (g.paid || Number(g.wages) ? money(g.paid?.wages ?? g.wages) : 'No salary set') },
          { head: 'Years', right: true, cell: (g) => Number(g.paid?.years ?? g.years) },
          { head: 'Gratuity', right: true, cell: (g) => <span className="font-medium">{money(g.paid?.amount ?? g.amount)}</span> },
          { head: 'Status', cell: (g) => <><GratuityStatus of={g} />{!g.paid && <PayoutNote of={g.payout} />}</> },
        ]}
        empty="No employees yet."
      />
    </>
  )
}

export function GratuityStatus({ of: g }: { of: Gratuity }) {
  if (g.paid) return <Badge value="paid">Paid {day(g.paid.paid_on)}</Badge>
  if (g.is_due) return <Badge value={g.left_on ? 'pending' : 'active'}>{g.left_on ? 'To be paid' : 'Has a right to it'}</Badge>
  return <Badge value="ended">{g.left_on ? 'Left before the time' : `From ${day(g.due_from)}`}</Badge>
}
