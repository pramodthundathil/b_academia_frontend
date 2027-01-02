import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Cover } from '../../components/Brand'
import { FormModal } from '../../components/Form'
import { Icon } from '../../components/icons'
import { Menu } from '../../components/Menu'
import { act, saved } from '../../components/toast'
import { Badge, Details, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { CourseDetail } from '../../lib/types'
import { saveCourseImage } from '../../lib/upload'
import { EnrollmentList } from '../enrollments/EnrollmentList'
import { CourseForm } from './CourseForm'
import { Builder } from './Builder'
import { CourseAssignments } from './CourseAssignments'
import { CourseAttendance } from './CourseAttendance'
import { CourseExams } from './CourseExams'
import { CourseLiveClasses } from './CourseLiveClasses'
import { CourseMaterials } from './CourseMaterials'
import { CourseSwitch } from './CourseSwitch'
import { ScoreCardList } from '../scorecards/ScoreCardList'
import { Plans } from './Plans'
import { StudentsProgress } from './StudentsProgress'
import { groupsFor } from './tabs'
import { Trainers } from './Trainers'

export default function CoursePage() {
  const { id } = useParams()
  const base = `/courses/${id}/`
  const query = useApi<CourseDetail>(base)
  const can = useCan()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [open, setOpen] = useState<'edit' | 'delete' | null>(null)
  const tab = params.get('tab') ?? 'curriculum'
  const group = groupsFor(can).find((g) => g.tabs.some((t) => t.key === tab))
  const move = (to: string, done: string) => act(() => api.post(`${base}${to}/`), done)

  return (
    <Loaded query={query}>
      {(c) => (
        <>
          <PageHead
            title={<span className="flex flex-wrap items-center gap-3">{c.title} <Badge value={c.status} /></span>}
            beside={<CourseSwitch id={c.id} tab={tab} />}
            note={[c.category_name, c.level, `${c.students} active ${c.students === 1 ? 'student' : 'students'}`].filter(Boolean).join(' · ')}
          >
            {can('course.update') && (
              <button type="button" className="btn-plain" onClick={() => setOpen('edit')}>
                <Icon name="pencil" /> Edit details
              </button>
            )}
            {can('course.publish') && c.status !== 'published' && (
              <button type="button" className="btn-main" disabled={c.missing_to_publish.length > 0} onClick={() => move('publish', 'Course published')}>
                Publish course
              </button>
            )}
            {((can('course.publish') && c.status !== 'archived') || (can('course.delete') && c.status !== 'published')) && (
              // A new menu, closed, once the status has changed.
              <Menu key={c.status} right plain name="More actions" className="btn-plain px-3" label={<Icon name="more" />}>
                {can('course.publish') && c.status === 'published' && (
                  <Action title="Unpublish" note="Turn it back into a draft." onClick={() => move('unpublish', 'Course is a draft again')} />
                )}
                {can('course.publish') && c.status !== 'archived' && <Action title="Archive" note="Put away a course you no longer run." onClick={() => move('archive', 'Course archived')} />}
                {can('course.delete') && c.status !== 'published' && <Action title="Delete" note="Remove it for good." isBad onClick={() => setOpen('delete')} />}
              </Menu>
            )}
          </PageHead>
          {tab === 'curriculum' && c.status === 'draft' && can('course.publish') && <PublishSteps course={c} />}
          {group && group.tabs.length > 1 && (
            <nav aria-label={group.label} className="pills mb-5 w-fit">
              {group.tabs.map((t) => (
                <Link key={t.key} to={`/courses/${c.id}?tab=${t.key}`} aria-current={t.key === tab ? 'page' : undefined} className="pill">
                  {t.label}
                </Link>
              ))}
            </nav>
          )}
          {tab === 'curriculum' && <Builder courseId={c.id} />}
          {tab === 'materials' && <CourseMaterials courseId={c.id} />}
          {tab === 'live' && <CourseLiveClasses courseId={c.id} />}
          {tab === 'attendance' && <CourseAttendance courseId={c.id} />}
          {tab === 'assignments' && <CourseAssignments courseId={c.id} />}
          {tab === 'exams' && <CourseExams courseId={c.id} />}
          {tab === 'plans' && <Plans courseId={c.id} />}
          {tab === 'trainers' && <Trainers course={c} />}
          {tab === 'students' && <StudentsProgress courseId={c.id} />}
          {tab === 'scorecards' && <ScoreCardList courseId={c.id} empty="No students in this course yet." />}
          {tab === 'about' && (
            <div className="card space-y-4">
              <Cover title={c.title} image={c.image} className="max-w-md rounded-xl" />
              {c.description && <p className="whitespace-pre-line">{c.description}</p>}
              <Details
                items={[
                  ['Category', c.category_name],
                  ['Level', c.level],
                  ['Language', c.language],
                  ['Access', `${c.access_months} months`],
                  ['Pass mark', `${c.pass_percentage}%`],
                ]}
              />
            </div>
          )}
          {tab === 'enrolments' && <EnrollmentList fixed={{ course: c.id }} hide="course" empty="No students in this course yet." />}
          {open === 'edit' && (
            <CourseForm
              course={c}
              onClose={() => setOpen(null)}
              onSubmit={async (data, image) => {
                await api.patch(base, data)
                await saveCourseImage(c.id, image, c.image)
                setOpen(null)
                await saved('Course saved')
              }}
            />
          )}
          {open === 'delete' && (
            <FormModal
              title={`Delete ${c.title}?`}
              submit="Delete"
              danger
              fields={[]}
              onClose={() => setOpen(null)}
              onSubmit={async () => {
                await api.delete(base)
                navigate('/courses')
                await saved('Course deleted')
              }}
            >
              <p>Its curriculum and fee plans are deleted too. This cannot be undone.</p>
            </FormModal>
          )}
        </>
      )}
    </Loaded>
  )
}

function Action({ title, note, isBad, onClick }: { title: string; note: string; isBad?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="block w-full rounded-xl px-3 py-2 text-left hover:bg-canvas" onClick={onClick}>
      <span className={`block font-medium ${isBad ? 'text-bad' : ''}`}>{title}</span>
      <span className="block text-xs text-ink-2">{note}</span>
    </button>
  )
}

const STEPS = [
  { word: 'topic', label: 'Add a lesson with a topic', tab: 'curriculum' },
  { word: 'trainer', label: 'Choose a trainer', tab: 'trainers' },
  { word: 'fee plan', label: 'Add a fee plan', tab: 'plans' },
]

/** What a draft still needs. The server decides; each step leads to the place to do it. */
function PublishSteps({ course: c }: { course: CourseDetail }) {
  const missing = c.missing_to_publish
  if (missing.length === 0) return <p className="mb-5 flex items-center gap-2 rounded-xl bg-ok-bg px-4 py-3 text-ok"><Icon name="check" /> Everything is ready. You can publish this course.</p>
  return (
    <section aria-label="Before you publish" className="card mb-5">
      <h2 className="text-base">Before you publish</h2>
      <ol className="mt-3 grid gap-2 sm:grid-cols-3">
        {STEPS.map((s, i) => {
          const done = !missing.some((m) => m.includes(s.word))
          const inside = (
            <>
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${done ? 'bg-ok-bg text-ok' : 'bg-lilac text-link'}`}>{done ? <Icon name="check" className="size-4" /> : i + 1}</span>
              <span className="min-w-0 flex-1">{s.label}</span>
            </>
          )
          return (
            <li key={s.tab}>
              {done ? (
                <span className="flex min-h-12 items-center gap-3 px-3 text-ink-2">{inside}<span className="sr-only">Done</span></span>
              ) : (
                <Link to={`/courses/${c.id}?tab=${s.tab}`} className="flex min-h-12 items-center gap-3 rounded-xl border border-line px-3 font-medium transition hover:border-violet/50 hover:bg-canvas">
                  {inside}
                  <Icon name="next" className="size-4 text-ink-2" />
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
