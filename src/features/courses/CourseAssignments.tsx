import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { when } from '../../lib/format'
import { useCan } from '../../lib/session'
import type { Assignment } from '../../lib/types'

/** Every assignment of a course. */
export function CourseAssignments({ courseId }: { courseId: string }) {
  const can = useCan()
  return (
      <DataList<Assignment>
        url="/assignments/"
        fixed={{ course: courseId }}
        search="Search assignments"
        action={
          can('assignment.create') && (
            <Link to={`/courses/${courseId}/assignments/new`} className="btn-main">
          <Icon name="plus" /> Add assignment
        </Link>
          )
        }
        columns={[
          {
            head: 'Title',
            sort: 'title',
            cell: (a) => (
              <>
                <Link to={`/courses/${courseId}/assignments/${a.id}`} className="link">
                  {a.title}
                </Link>{' '}
                {!a.is_published && <span className="text-ink-2">(hidden)</span>}
              </>
            ),
          },
          { head: 'Subject', cell: (a) => a.subject_title },
          { head: 'Due', sort: 'due', cell: (a) => (a.due_at ? when(a.due_at) : 'No date') },
          { head: 'Handed in', right: true, cell: (a) => a.handed_in },
          { head: 'To mark', right: true, cell: (a) => a.to_mark || '–' },
        ]}
        empty="No assignments yet. Students can open an assignment any time while they study its subject."
      />
  )
}
