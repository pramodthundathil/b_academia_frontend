import { Link, useNavigate } from 'react-router'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { Badge, PageHead } from '../../components/ui'
import { marks } from '../../lib/format'
import { useNew } from '../../lib/hooks'
import { useCan } from '../../lib/session'
import type { Exam } from '../../lib/types'
import { ChooseCourse, PLACE, subjectGroup, usePlace } from './shared'

/** Its lessons, and the other subjects it covers besides the one it stands under. */
function covers(e: Exam): string {
  const others = [...new Set(e.lessons.map((l) => l.subject))].filter((s) => s !== e.subject_title)
  return [e.lessons.map((l) => l.title).join(', '), others.length && `also ${others.join(', ')}`].filter(Boolean).join(' · ')
}

/** Every exam, subject by subject. A trainer sees those of their own courses. */
export default function ExamsPage() {
  const can = useCan()
  const navigate = useNavigate()
  const place = usePlace()
  const [isOpen, setOpen] = useNew()
  const state = { from: `/exams${place.query}` }
  const add = (course: string) => navigate(`/courses/${course}/exams/new${place.subject ? `?subject=${place.subject}` : ''}`, { state })
  return (
    <>
      <PageHead title="Exams" note="Exams of every course. One that covers several subjects is listed under the first." />
      <DataList<Exam>
        url="/exams/"
        fixed={{ group: 'subject' }}
        search="Search exam or course"
        pickers={PLACE}
        kpis={[
          { show: '', label: 'All exams', icon: 'exam' },
          { show: 'published', label: 'Published', icon: 'check', tone: 'ok' },
          { show: 'to_mark', label: 'With papers to mark', icon: 'inbox', tone: 'warn' },
          { show: 'requests', label: 'With time requests', icon: 'clock', tone: 'warn' },
          { show: 'draft', label: 'Draft', icon: 'hide' },
        ]}
        filters={[
          {
            name: 'show',
            label: 'Status',
            options: [
              { value: 'published', label: 'Published' },
              { value: 'to_mark', label: 'To mark' },
              { value: 'requests', label: 'Requests' },
              { value: 'draft', label: 'Draft' },
            ],
          },
        ]}
        action={
          can('exam.create') && (
            <button type="button" className="btn-main" onClick={() => (place.course ? add(place.course) : setOpen(true))}>
              <Icon name="plus" /> Add exam
            </button>
          )
        }
        groupBy={(e) => subjectGroup({ id: e.course, title: e.course_title }, e.subject ? { id: e.subject, title: e.subject_title } : null, 'No lessons')}
        columns={[
          {
            head: 'Title',
            sort: 'title',
            cell: (e) => (
              <>
                <Link to={`/courses/${e.course}/exams/${e.id}`} state={state} className="link">
                  {e.title}
                </Link>
                <p className="text-xs text-ink-2">{covers(e)}</p>
              </>
            ),
          },
          { head: 'Status', cell: (e) => <Badge value={e.is_published ? 'published' : 'draft'} /> },
          { head: 'Questions', cell: (e) => `${e.questions_count}, ${marks(e.total_marks ?? 0)} marks` },
          { head: 'Time', right: true, cell: (e) => `${e.duration_minutes} min` },
          { head: 'Requests', right: true, cell: (e) => e.requests || '–' },
          { head: 'To mark', right: true, cell: (e) => e.to_mark || '–' },
          ...(can('exam.update')
            ? [
                {
                  head: 'Actions',
                  right: true,
                  cell: (e: Exam) => (
                    <Link to={`/courses/${e.course}/exams/${e.id}?view=details`} state={state} aria-label={`Edit ${e.title}`} className="link">
                      Edit
                    </Link>
                  ),
                },
              ]
            : []),
        ]}
        empty="No exams yet. An exam covers one or more lessons, and opens when a student completes them."
      />
      {isOpen && <ChooseCourse title="Add exam" onChoose={add} onClose={() => setOpen(false)} />}
    </>
  )
}
