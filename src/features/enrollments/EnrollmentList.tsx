import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Badge, Who } from '../../components/ui'
import { date, label } from '../../lib/format'
import type { Enrollment } from '../../lib/types'

type Props = { fixed?: Record<string, string>; hide?: 'student' | 'course'; empty: string }

export function EnrollmentList({ fixed, hide, empty }: Props) {
  return (
    <DataList<Enrollment>
      url="/enrollments/"
      fixed={fixed}
      search="Search student or course"
      filters={[
        {
          name: 'status',
          label: 'Status',
          options: ['active', 'frozen', 'expired', 'revoked', 'completed'].map((value) => ({ value, label: label(value) })),
        },
        { name: 'show', label: 'Fees', options: [{ value: 'unpaid', label: 'Not paid yet' }], isMenu: true },
      ]}
      columns={[
        {
          head: hide === 'student' ? 'Course' : 'Student',
          cell: (e) =>
            hide === 'student' ? (
              <Link to={`/enrollments/${e.id}`} className="link">
                {e.course}
              </Link>
            ) : (
              <Who name={e.student} to={`/enrollments/${e.id}`} note={!hide && e.course} />
            ),
        },
        {
          head: 'Plan',
          cell: (e) => (
            <span>
              {e.plan}
              {e.access_scope === 'subjects' && e.subject_accesses.length > 0 && (
                <span className="block text-xs text-ink-2">
                  {e.subject_accesses.map((s) => s.subject).join(', ')}
                </span>
              )}
            </span>
          ),
        },
        { head: 'Payment', cell: (e) => <Badge value={e.payment_status} /> },
        { head: 'Status', cell: (e) => <Badge value={e.status} /> },
        { head: 'Started', sort: 'added', cell: (e) => date(e.starts_at) },
        { head: 'Access until', sort: 'expires', cell: (e) => date(e.access_expires_at) },
      ]}
      empty={empty}
    />
  )
}
