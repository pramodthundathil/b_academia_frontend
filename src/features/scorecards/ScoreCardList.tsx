import { DataList } from '../../components/DataList'
import { Bar } from '../../components/Progress'
import { Badge, Who } from '../../components/ui'
import type { ScoreCardRow } from '../../lib/types'

export function ScoreCardList({ courseId, empty }: { courseId?: string; empty: string }) {
  return (
    <DataList<ScoreCardRow>
      url="/scorecards/"
      fixed={courseId ? { course: courseId } : undefined}
      search={courseId ? 'Search students' : 'Search student or course'}
      filters={[
        {
          name: 'certificate',
          label: 'Certificate',
          options: [
            { value: 'issued', label: 'Issued' },
            { value: 'waiting', label: 'Not issued' },
          ],
        },
      ]}
      columns={[
        {
          head: 'Student',
          sort: 'student',
          cell: (s) => <Who name={s.student} to={`/scorecards/${s.id}`} note={courseId ? s.student_email : s.course} />,
        },
        {
          head: 'Progress',
          cell: (s) => (
            <div className="w-36">
              <p className="mb-1">{s.percent}%</p>
              <Bar percent={s.percent} label={`${s.student} progress`} />
            </div>
          ),
        },
        { head: 'Enrolment', cell: (s) => <Badge value={s.status} /> },
        { head: 'Certificate', cell: (s) => (s.has_certificate ? <Badge value="approved">Issued</Badge> : <Badge value="none">Not issued</Badge>) },
      ]}
      empty={empty}
    />
  )
}
