import { Link, useNavigate } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { Badge, PageHead } from '../../components/ui'
import { when } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import type { Assignment } from '../../lib/types'
import { ChooseCourse, PLACE, subjectGroup, usePlace } from './shared'

/** Every assignment, subject by subject. A trainer sees those of their own courses. */
export default function AssignmentsPage() {
  const can = useCan()
  const navigate = useNavigate()
  const place = usePlace()
  const [isOpen, setOpen] = useNew()
  const state = { from: `/assignments${place.query}` }
  const add = (course: string) => navigate(`/courses/${course}/assignments/new${place.subject ? `?subject=${place.subject}` : ''}`, { state })
  return (
    <>
      <PageHead title="Assignments" note="Work set in every course, subject by subject." />
      <DataList<Assignment>
        url="/assignments/"
        fixed={{ group: 'subject' }}
        search="Search assignment, subject or course"
        pickers={PLACE}
        kpis={[
          { show: '', label: 'All assignments', icon: 'pencil' },
          { show: 'open', label: 'Open now', icon: 'check', tone: 'ok' },
          { show: 'to_mark', label: 'With work to mark', icon: 'inbox', tone: 'warn' },
          { show: 'past_due', label: 'Past due', icon: 'clock', tone: 'bad' },
          { show: 'hidden', label: 'Hidden', icon: 'hide' },
        ]}
        filters={[
          {
            name: 'show',
            label: 'Status',
            options: [
              { value: 'open', label: 'Open' },
              { value: 'to_mark', label: 'To mark' },
              { value: 'past_due', label: 'Past due' },
              { value: 'hidden', label: 'Hidden' },
            ],
          },
        ]}
        action={
          can('assignment.create') && (
            <button type="button" className="btn-main" onClick={() => (place.course ? add(place.course) : setOpen(true))}>
              <Icon name="plus" /> Add assignment
            </button>
          )
        }
        groupBy={(a) => subjectGroup({ id: a.course_id, title: a.course_title }, { id: a.subject, title: a.subject_title }, '')}
        columns={[
          {
            head: 'Title',
            sort: 'title',
            cell: (a) => (
              <>
                <Link to={`/courses/${a.course_id}/assignments/${a.id}`} state={state} className="link">
                  {a.title}
                </Link>
                {a.lesson_title && <p className="text-xs text-ink-2">{a.lesson_title}</p>}
              </>
            ),
          },
          { head: 'Status', cell: (a) => <Badge value={a.is_published ? 'published' : 'draft'}>{a.is_published ? 'Shown' : 'Hidden'}</Badge> },
          { head: 'Due', sort: 'due', cell: (a) => (a.due_at ? when(a.due_at) : 'No date') },
          { head: 'Marks', right: true, cell: (a) => a.max_marks },
          { head: 'Handed in', right: true, cell: (a) => a.handed_in },
          { head: 'To mark', right: true, cell: (a) => a.to_mark || '–' },
          ...(can('assignment.update')
            ? [
                {
                  head: 'Actions',
                  right: true,
                  cell: (a: Assignment) => (
                    <Link to={`/courses/${a.course_id}/assignments/${a.id}?edit`} state={state} aria-label={`Edit ${a.title}`} className="link">
                      Edit
                    </Link>
                  ),
                },
              ]
            : []),
        ]}
        empty="No assignments yet. Add the first one."
      />
      {isOpen && <ChooseCourse title="Add assignment" onChoose={add} onClose={() => setOpen(false)} />}
    </>
  )
}
