import { DataList } from '../../components/DataList'
import { Bar } from '../../components/Progress'
import { Who } from '../../components/ui'
import { ago, date } from '../../lib/format'
import type { StudentProgress } from '../../lib/types'

/** How every student of a course is getting on. */
export function StudentsProgress({ courseId }: { courseId: string }) {
  return (
    <DataList<StudentProgress>
      url={`/courses/${courseId}/progress/`}
      search="Search students"
      filters={[{ name: 'activity', label: 'Activity', options: [{ value: 'quiet', label: 'None for 7 days' }] }]}
      columns={[
        {
          head: 'Student',
          sort: 'student',
          cell: (s) => <Who name={s.student} to={`/courses/${courseId}/students/${s.id}`} note={s.student_email} />,
        },
        {
          head: 'Progress',
          sort: 'progress',
          cell: (s) => (
            <div className="w-36">
              <p className="mb-1">
                {s.percent}% <span className="text-ink-2">({s.done} of {s.total})</span>
              </p>
              <Bar percent={s.percent} label={`${s.student} progress`} />
            </div>
          ),
        },
        { head: 'Last active', sort: 'active', cell: (s) => ago(s.last_active) },
        { head: 'Access until', cell: (s) => date(s.access_expires_at) },
      ]}
      empty="No active students in this course yet."
    />
  )
}
