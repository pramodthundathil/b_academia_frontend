import type { ReactNode } from 'react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Description } from '../../components/Description'
import { Icon } from '../../components/icons'
import { Bar } from '../../components/Progress'
import { Empty } from '../../components/ui'
import { clock, date, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { LearnCourse, LearnLesson, LearnSubject, MyAssignmentRow, MyLiveClass, Page } from '../../lib/types'
import { PathSubject } from './CoursePath'
import { goalOf } from './goal'
import { useCourse } from './LearnLayout'
import { Updates } from './Updates'
import { assignmentNote } from './work'

/** The course: what is next, the whole path, and what is due. A link to one subject opens it in the path. */
export default function LearnCoursePage() {
  const { id = '', subjectId } = useParams()
  return <CourseHome key={subjectId} id={id} subjectId={subjectId} course={useCourse()} />
}

function CourseHome({ id, subjectId, course: c }: { id: string; subjectId?: string; course: LearnCourse }) {
  const current = c.subjects.find((s) => s.lessons.some((l) => l.topics.some((t) => t.id === c.next?.id)))
  // One lesson is open at first: the one to go on with. The rest open when asked.
  const [open, setOpen] = useState<string[]>(() => {
    const subject = c.subjects.find((s) => s.id === subjectId) ?? current ?? c.subjects[0]
    const lesson = subject?.lessons.find((l) => l.topics.some((t) => t.id === c.next?.id)) ?? subject?.lessons.find((l) => l.state !== 'completed' && l.state !== 'locked') ?? subject?.lessons[0]
    return [subject?.id, lesson?.id].filter((id) => id !== undefined)
  })
  const toggle = (id: string) => setOpen((now) => (now.includes(id) ? now.filter((o) => o !== id) : [...now, id]))
  const lessons = c.subjects.flatMap((s) => s.lessons)
  const lessonsDone = lessons.filter((l) => l.state === 'completed').length
  return (
    <div className="text-base">
      <UpNext id={id} course={c} subject={current} />
      <Updates className="mt-6" />
      <div className="mt-10 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <section aria-labelledby="path-title">
            <h2 id="path-title" className="text-[22px]">Course content</h2>
            {lessons.length > 0 && (
              <div className="mt-3 mb-5">
                <div className="mb-2 flex flex-wrap justify-between gap-x-4 text-[15px]">
                  <p className="font-medium">{c.percent}% complete</p>
                  <p className="text-ink-2">
                    {lessonsDone} of {lessons.length} {lessons.length === 1 ? 'lesson' : 'lessons'} done
                  </p>
                </div>
                <Bar percent={c.percent} label="Course progress" />
              </div>
            )}
            {c.subjects.length === 0 && <Empty>Nothing has been added to this course yet.</Empty>}
            <ol>
              {c.subjects.map((s, i) => (
                <PathSubject key={s.id} courseId={id} subject={s} number={i + 1} open={open} current={s === current} onToggle={toggle} nextId={c.next?.id} jump={s.id === subjectId} />
              ))}
            </ol>
          </section>
          {c.description && (
            <section className="mt-12">
              <h2 className="mb-3 text-[22px]">About this course</h2>
              <Description text={c.description} title={c.title} className="max-w-[65ch] text-ink-2" />
            </section>
          )}
        </div>
        <aside className="space-y-10">
          <Due id={id} />
          <LiveClasses id={id} />
          <p className="text-[15px] text-ink-2">You can use this course until {date(c.access_expires_at)}.</p>
        </aside>
      </div>
    </div>
  )
}

function UpNext({ id, course: c, subject }: { id: string; course: LearnCourse; subject?: LearnSubject }) {
  const next = c.next
  const lesson = subject?.lessons.find((l) => l.topics.some((t) => t.id === next?.id))
  const topic = lesson?.topics.find((t) => t.id === next?.id)
  const all = c.total > 0 && c.done === c.total
  const what = topic?.videos ? 'video' : 'topic'
  return (
    <section aria-labelledby="next-title" className="mt-6 rounded-2xl bg-link px-5 py-4 text-white sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-sm text-[#dcd5ff]">{next ? 'Up next' : all ? 'Well done' : 'Welcome'}</p>
          <h2 id="next-title" className="my-0.5 text-lg leading-snug break-words sm:text-xl">
            {next ? next.topic : all ? 'You have finished this course' : 'Your lessons will appear here'}
          </h2>
          <p className="text-sm text-[#dcd5ff]">{next ? `${next.lesson}, in ${next.subject}` : all ? 'You can go back to any lesson whenever you like.' : 'Choose a subject below to begin.'}</p>
        </div>
        {(next || all) && (
          <Link to={next ? `/learn/${id}/topics/${next.id}` : `/learn/${id}/scorecard`} className="btn min-h-11 bg-white px-5 font-semibold text-link-deep hover:bg-lilac focus-visible:outline-white max-sm:w-full">
            <Icon name={next ? 'play' : 'award'} className="size-4" />
            {!next ? 'See your score card' : next.position > 5 ? `Resume at ${clock(next.position)}` : topic?.state === 'in_progress' ? `Continue ${what}` : `Start ${what}`}
          </Link>
        )}
      </div>
      {subject && lesson && <Steps subject={subject} lesson={lesson} />}
    </section>
  )
}

/** The topics of the current lesson as a thin bar, each as wide as it is long. */
function Steps({ subject, lesson }: { subject: LearnSubject; lesson: LearnLesson }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <ol className="flex min-w-0 flex-1 basis-60 gap-1">
        {lesson.topics.map((t) => (
          <li key={t.id} className={`h-1.5 rounded-full ${t.state === 'completed' ? 'bg-white' : 'bg-[#7c66e6]'}`} style={{ flex: `${t.minutes || 10} 1 0` }}>
            <span className="sr-only">
              {t.title}
              {t.state === 'completed' && ', done'}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-[#dcd5ff]">{goalOf(subject, lesson)}</p>
    </div>
  )
}

function Due({ id }: { id: string }) {
  const { data } = useApi<Page<MyAssignmentRow>>(`/learn/courses/${id}/assignments/?show=todo&page_size=3`)
  if (!data?.count) return null
  return (
    <Dated title="Assignments due" all={`/learn/${id}/assignments`} more={data.count > data.results.length}>
      {data.results.map((a) => {
        const { text, late } = assignmentNote(a)
        return <DatedRow key={a.id} to={`/learn/${id}/assignments/${a.id}`} at={a.due_at} title={a.title} note={text} late={late} />
      })}
    </Dated>
  )
}

function LiveClasses({ id }: { id: string }) {
  const { data } = useApi<Page<MyLiveClass>>(`/learn/courses/${id}/live-classes/?show=upcoming&page_size=3`)
  const coming = data?.results ?? []
  if (!coming.length) return null
  return (
    <Dated title="Live classes" all={`/learn/${id}/live`} more>
      {coming.map((lc) => (
        <DatedRow key={lc.id} to={`/learn/${id}/live/${lc.id}`} at={lc.scheduled_at} title={lc.title} note={lc.status === 'live' ? 'Live now' : `Upcoming · ${when(lc.scheduled_at)}`} live={lc.status === 'live'} />
      ))}
    </Dated>
  )
}

function Dated({ title, all, more, children }: { title: string; all: string; more: boolean; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-[22px]">{title}</h2>
        {more && (
          <Link to={all} aria-label={`See all: ${title}`} className="link">
            See all
          </Link>
        )}
      </div>
      <ul>{children}</ul>
    </section>
  )
}

function DatedRow({ to, at, title, note, late, live }: { to: string; at: string | null; title: string; note: string; late?: boolean; live?: boolean }) {
  const day = at ? new Date(at) : null
  return (
    <li className="border-t border-line">
      <Link to={to} className="group flex items-center gap-4 py-4">
        <span aria-hidden className={`flex h-14 w-13 shrink-0 flex-col items-center justify-center rounded-[10px] ${late ? 'bg-bad-bg text-bad' : live ? 'bg-ok text-white' : 'bg-lilac text-link-deep'}`}>
          {day ? (
            <>
              <span className="font-display text-xl leading-none font-semibold">{day.getDate()}</span>
              <span className="mt-1 text-sm leading-none">{day.toLocaleDateString('en-IN', { month: 'short' })}</span>
            </>
          ) : (
            <Icon name="pencil" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block leading-snug font-medium break-words group-hover:text-link">{title}</span>
          <span className={`block text-[15px] ${late ? 'text-bad' : live ? 'font-medium text-ok' : 'text-ink-2'}`}>{note}</span>
        </span>
      </Link>
    </li>
  )
}
