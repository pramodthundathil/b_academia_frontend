import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Cover } from '../../components/Brand'
import { DataList } from '../../components/DataList'
import type { IconName } from '../../components/icons'
import { Icon } from '../../components/icons'
import { Badge, PageHead, Panel, Who } from '../../components/ui'
import { when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan, useMe } from '../../lib/session'
import type { AttemptRow, Course, Page, SubmissionRow } from '../../lib/types'

const FEW = 4

/** A trainer's first screen: what is waiting for them, and the courses they teach. */
export default function TeachPage() {
  const me = useMe()
  return (
    <>
      <PageHead title={`Hello, ${me.user.full_name.split(' ')[0]}`} note="What is waiting for you, and the courses you teach." />
      <Waiting />
      <h2 className="mb-3 text-lg">Your courses</h2>
      <DataList<Course> url="/courses/" card={(c) => <CourseCard course={c} />} empty="You are not teaching a course yet. Your academy will assign you." />
    </>
  )
}

/** Work to mark and requests to answer. Each list shows the first few; its course shows the rest. */
function Waiting() {
  const can = useCan()
  const show = (allowed: boolean, path: string) => (allowed ? `${path}&page_size=${FEW}` : null)
  const work = useApi<Page<SubmissionRow>>(show(can('assignment.grade'), '/submissions/?status=submitted')).data
  const exams = useApi<Page<AttemptRow>>(show(can('exam.grade') && can('exam.results_view'), '/attempts/?status=submitted')).data
  const times = useApi<Page<AttemptRow>>(show(can('exam_request.decide'), '/attempts/?status=requested')).data
  const all = [work, exams, times]
  if (!all.some((p) => p?.count)) return null
  return (
    <div className="mb-8 grid items-start gap-4 md:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
      {!!work?.count && (
        <List title="Assignments to mark" icon="pencil" count={work.count}>
          {work.results.map((s) => (
            <Who key={s.id} name={s.student} to={`/courses/-/submissions/${s.id}`} note={s.assignment} />
          ))}
        </List>
      )}
      {!!exams?.count && (
        <List title="Exams to mark" icon="exam" count={exams.count}>
          {exams.results.map((a) => (
            <Who key={a.id} name={a.student} to={`/courses/${a.course_id}/attempts/${a.id}`} note={a.exam} />
          ))}
        </List>
      )}
      {!!times?.count && (
        <List title="Exam reschedule requests" icon="clock" count={times.count}>
          {times.results.map((a) => (
            <Who key={a.id} name={a.student} to={`/courses/${a.course_id}/exams/${a.exam_id}?view=students`} note={`${a.exam}, ${when(a.wanted_at)}`} />
          ))}
        </List>
      )}
    </div>
  )
}

function List({ title, icon, count, children }: { title: string; icon: IconName; count: number; children: ReactNode[] }) {
  return (
    <Panel title={title} icon={icon} action={<span className="rounded-full bg-warn-bg px-2.5 py-0.5 font-semibold text-warn">{count}</span>}>
      <ul className="divide-y divide-line">
        {children.map((child, n) => (
          <li key={n} className="px-5 py-3">
            {child}
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function CourseCard({ course: c }: { course: Course }) {
  const can = useCan()
  const to = `/courses/${c.id}`
  const links: ([string, string, IconName] | false)[] = [
    ['Curriculum', to, 'layers'],
    can('live.view') && ['Live classes', `${to}?tab=live`, 'video'],
    can('progress.view_students') && ['Students', `${to}?tab=students`, 'users'],
    can('assignment.view') && ['Assignments', `${to}?tab=assignments`, 'pencil'],
    can('exam.view') && ['Exams', `${to}?tab=exams`, 'exam'],
  ]
  return (
    <article className="card flex flex-col overflow-hidden p-0">
      <Cover title={c.title} className="h-24" />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-base break-words">
            <Link to={to} className="hover:text-link">
              {c.title}
            </Link>
          </h3>
          <Badge value={c.status} />
        </div>
        <p className="mt-1 text-ink-2">
          {c.students} active {c.students === 1 ? 'student' : 'students'}
        </p>
        <nav aria-label={c.title} className="mt-auto grid grid-cols-2 gap-2 pt-5">
          {links.map(
            (l) =>
              l && (
                <Link key={l[0]} to={l[1]} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 font-medium hover:border-violet/50 hover:bg-canvas">
                  <Icon name={l[2]} className="size-[18px] text-link" /> {l[0]}
                </Link>
              ),
          )}
        </nav>
      </div>
    </article>
  )
}
