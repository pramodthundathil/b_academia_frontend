import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { Badge } from '../../components/ui'
import { marks } from '../../lib/format'
import { useCan } from '../../lib/session'
import type { Exam } from '../../lib/types'

/** Every exam of a course. */
export function CourseExams({ courseId }: { courseId: string }) {
  const can = useCan()
  return (
      <DataList<Exam>
        url="/exams/"
        fixed={{ course: courseId }}
        search="Search exams"
        action={
          can('exam.create') && (
            <Link to={`/courses/${courseId}/exams/new`} className="btn-main">
          <Icon name="plus" /> Add exam
        </Link>
          )
        }
        columns={[
          {
            head: 'Title',
            sort: 'title',
            cell: (e) => (
              <Link to={`/courses/${courseId}/exams/${e.id}`} className="link">
                {e.title}
              </Link>
            ),
          },
          { head: 'Lessons', cell: (e) => e.lessons.map((l) => l.title).join(', ') },
          { head: 'Questions', cell: (e) => `${e.questions_count}, ${marks(e.total_marks ?? 0)} marks` },
          { head: 'Status', cell: (e) => <Badge value={e.is_published ? 'published' : 'draft'} /> },
          { head: 'Reschedule requests', right: true, cell: (e) => e.requests || '–' },
          { head: 'To mark', right: true, cell: (e) => e.to_mark || '–' },
        ]}
        empty="No exams yet. An exam covers one or more lessons, and opens when a student completes them."
      />
  )
}
