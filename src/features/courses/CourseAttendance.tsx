import { DataList } from '../../components/DataList'
import { Who } from '../../components/ui'
import { spent, when } from '../../lib/format'
import type { CourseAttendanceRow } from '../../lib/types'

/** How often each student of a course came to its live classes. */
export function CourseAttendance({ courseId }: { courseId: string }) {
  return (
    <>
      <p className="mb-4 text-ink-2">Live classes that have ended since each student enrolled. Classes on lessons a student had not unlocked count as missed.</p>
      <DataList<CourseAttendanceRow>
        url={`/courses/${courseId}/attendance/`}
        search="Search students"
        columns={[
          { head: 'Student', sort: 'student', cell: (r) => <Who name={r.student} note={r.student_email} /> },
          { head: 'Present', sort: 'present', right: true, cell: (r) => r.present },
          { head: 'Left early', right: true, cell: (r) => r.left_early },
          { head: 'Missed', right: true, cell: (r) => r.missed },
          { head: 'Time in class', sort: 'duration', right: true, cell: (r) => spent(r.duration_seconds) },
          { head: 'Last joined', sort: 'last', cell: (r) => when(r.last_joined_at) },
        ]}
        empty="No active students in this course yet."
      />
    </>
  )
}
