import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Icon } from '../../components/icons'
import { Bar, Ring } from '../../components/Progress'
import { Badge, Empty, Panel } from '../../components/ui'
import { clock, date, money, when, words } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { LearnSubject, MyAssignmentRow, MyExam, MyLiveClass, Page } from '../../lib/types'
import { useCourse } from './LearnLayout'
import { StudentPayButton } from './StudentPayButton'
import { AssignmentChip, ExamChip, examNext } from './work'

export default function LearnCoursePage() {
  const { id } = useParams()
  const c = useCourse()
  const all = c.total > 0 && c.done === c.total
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        <section className="relative overflow-hidden rounded-card p-6 text-white sm:p-8" style={{ background: 'var(--stage-gradient)' }}>
          <svg viewBox="22 22 56 56" aria-hidden className="absolute -right-8 -bottom-24 hidden h-80 opacity-15 sm:block">
            <path d="M22 32 32 22h4v56H22zM40 22h22a12 12 0 0 1 0 24H40zM40 50h24a14 14 0 0 1 0 28H40z" fill="#fff" />
          </svg>
          <div className="relative flex flex-wrap items-center gap-6">
            <span className="rounded-full bg-white p-1.5">
              <Ring percent={c.percent} label="Course progress" size={88} />
            </span>
            <div className="min-w-0 flex-1 basis-60">
              <p className="text-white/85">{c.next ? (c.done ? 'Carry on with' : 'Start with') : all ? 'Well done' : 'Welcome'}</p>
              <h1 className="mt-1 text-2xl break-words">{c.next ? c.next.topic : c.title}</h1>
              <p className="mt-1 text-white/85">{c.next ? `${c.next.subject}, ${c.next.lesson}` : all ? 'You have finished everything in this course.' : 'Choose a subject to begin.'}</p>
            </div>
            {c.next && (
              <Link to={`/learn/${id}/topics/${c.next.id}`} className="btn bg-white text-link shadow-pop hover:bg-lilac focus-visible:outline-white">
                <Icon name="play" /> {c.next.position > 5 ? `Resume at ${clock(c.next.position)}` : c.done ? 'Continue' : 'Start'}
              </Link>
            )}
          </div>
        </section>
        <section>
          <h2 className="mb-3 text-lg">Subjects</h2>
          {c.subjects.length === 0 && (
            <div className="card">
              <Empty>Nothing has been added to this course yet.</Empty>
            </div>
          )}
          <ul className="grid gap-4 sm:grid-cols-2">
            {c.subjects.map((s, i) => (
              <li key={s.id} className="flex *:flex-1">
                <SubjectCard subject={s} number={i + 1} to={`/learn/${id}/subjects/${s.id}`} />
              </li>
            ))}
          </ul>
        </section>
        {c.description && (
          <section className="card">
            <h2 className="mb-2 text-base">About this course</h2>
            <p className="max-w-3xl whitespace-pre-line text-ink-2">{c.description}</p>
          </section>
        )}
      </div>
      <aside className="space-y-6">
        <LiveClasses courseId={id!} />
        <ToDo courseId={id!} />
        <Exams courseId={id!} />
        <p className="flex items-center gap-2 px-1 text-ink-2">
          <Icon name="calendar" className="size-[18px]" /> Your access ends on {date(c.access_expires_at)}
        </p>
      </aside>
    </div>
  )
}

function SubjectCard({ subject: s, number, to }: { subject: LearnSubject; number: number; to: string }) {
  if (s.has_access === false) {
    return (
      <div className="card flex flex-col bg-neutral-bg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-4">
            <span className="notch flex size-11 shrink-0 items-center justify-center bg-line font-display text-lg font-semibold text-ink-2">
              {number}
            </span>
            <div className="min-w-0">
              <h3 className="text-base break-words">{s.title}</h3>
              {s.description && <p className="mt-1 line-clamp-2 text-ink-2">{words(s.description)}</p>}
            </div>
          </div>
          <Badge value={s.payment_status ?? 'pending'} />
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
          <p className="text-sm text-ink-2">
            {s.amount ? `Pay ${money(s.amount)} to unlock this subject.` : 'Payment required to unlock.'}
          </p>
          {s.subject_access_id && <StudentPayButton subjectAccessId={s.subject_access_id} amount={s.amount} />}
        </div>
      </div>
    )
  }
  const n = s.lessons.length
  return (
    <Link to={to} className="card-link flex flex-col">
      <div className="flex items-start gap-4">
        <span className="notch flex size-11 shrink-0 items-center justify-center bg-lilac font-display text-lg font-semibold text-link">{number}</span>
        <div className="min-w-0">
          <h3 className="text-base break-words">{s.title}</h3>
          {s.description && <p className="mt-1 line-clamp-2 text-ink-2">{words(s.description)}</p>}
        </div>
      </div>
      <div className="mt-auto pt-5">
        <Bar percent={s.percent} label={`${s.title} progress`} />
        <p className="mt-2 flex justify-between gap-2">
          <span className="text-ink-2">
            {s.lessons_done} of {n} {n === 1 ? 'lesson' : 'lessons'}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-link">
            {s.percent === 100 ? 'Review' : s.done ? 'Continue' : 'Start'} <Icon name="next" className="size-4" />
          </span>
        </p>
      </div>
    </Link>
  )
}

function LiveClasses({ courseId }: { courseId: string }) {
  const { data } = useApi<Page<MyLiveClass>>(`/learn/courses/${courseId}/live-classes/?page_size=4`)
  const active = data?.results.filter((lc) => lc.status === 'live' || lc.status === 'scheduled') ?? []
  if (!active.length) return null
  return (
    <Panel title="Live classes" icon="video" action={<Link to={`/learn/${courseId}/live`} className="link">See all</Link>}>
      <ul className="divide-y divide-line">
        {active.slice(0, 3).map((lc) => (
          <Row
            key={lc.id}
            to={`/learn/${courseId}/live/${lc.id}`}
            title={lc.title}
            note={`${lc.lesson_title} · ${when(lc.scheduled_at)}`}
            chip={lc.is_locked ? <Badge value="ended">Closed</Badge> : <Badge value={lc.status} />}
          />
        ))}
      </ul>
    </Panel>
  )
}

/** The first few pieces of work still to hand in. */
function ToDo({ courseId }: { courseId: string }) {
  const { data } = useApi<Page<MyAssignmentRow>>(`/learn/courses/${courseId}/assignments/?show=todo&page_size=3`)
  if (!data?.count) return null
  return (
    <Panel title="To hand in" icon="pencil" action={<Link to={`/learn/${courseId}/assignments`} className="link">See all</Link>}>
      <ul className="divide-y divide-line">
        {data.results.map((a) => (
          <Row key={a.id} to={`/learn/${courseId}/assignments/${a.id}`} title={a.title} note={a.due_at ? `Due ${when(a.due_at)}` : 'Open any time'} chip={<AssignmentChip assignment={a} />} />
        ))}
      </ul>
    </Panel>
  )
}

function Exams({ courseId }: { courseId: string }) {
  const { data } = useApi<Page<MyExam>>(`/learn/courses/${courseId}/exams/?page_size=3`)
  if (!data?.count) return null
  return (
    <Panel title="Exams" icon="exam" action={<Link to={`/learn/${courseId}/exams`} className="link">See all</Link>}>
      <ul className="divide-y divide-line">
        {data.results.map((e) => (
          <Row key={e.id} to={`/learn/${courseId}/exams/${e.id}`} title={e.title} note={examNext(e)} chip={<ExamChip exam={e} />} />
        ))}
      </ul>
    </Panel>
  )
}

function Row({ to, title, note, chip }: { to: string; title: string; note: string; chip: ReactNode }) {
  return (
    <li>
      <Link to={to} className="block px-5 py-3 hover:bg-canvas">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 font-medium break-words">{title}</span>
          {chip}
        </span>
        <span className="mt-0.5 block text-xs text-ink-2">{note}</span>
      </Link>
    </li>
  )
}
