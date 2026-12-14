import { Link, useParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { PageHead } from '../../components/ui'
import { marks, when } from '../../lib/format'
import type { MyAssignmentRow } from '../../lib/types'
import { AssignmentChip } from './work'

export default function AssignmentsPage() {
  const { id } = useParams()
  return (
    <>
      <PageHead title="Assignments" note="You can do these at any time." />
      <DataList<MyAssignmentRow>
        url={`/learn/courses/${id}/assignments/`}
        filters={[
          {
            name: 'show',
            label: 'Show',
            options: [
              { value: 'todo', label: 'To do' },
              { value: 'done', label: 'Handed in' },
            ],
          },
        ]}
        columns={[
          {
            head: 'Title',
            cell: (a) => (
              <>
                <Link to={`/learn/${id}/assignments/${a.id}`} className="link">
                  {a.title}
                </Link>
                <p className="text-ink-2">{[a.subject, a.lesson].filter(Boolean).join(', ')}</p>
              </>
            ),
          },
          { head: 'Due', cell: (a) => (a.due_at ? when(a.due_at) : 'No date') },
          { head: 'Status', cell: (a) => <AssignmentChip assignment={a} /> },
          { head: 'Marks', right: true, cell: (a) => (a.marks === null ? `Out of ${a.max_marks}` : `${marks(a.marks)} of ${a.max_marks}`) },
        ]}
        empty="No assignments in this course yet."
      />
    </>
  )
}
