import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Description } from '../../components/Description'
import { Icon } from '../../components/icons'
import { contents, money, spent } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { LearnSubject, LearnTopic, MyAssignmentRow, MyExam, Page } from '../../lib/types'
import { StudentPayButton } from './StudentPayButton'
import { assignmentNote, examNext } from './work'

type Props = { courseId: string; subject: LearnSubject; number: number; open: boolean; current: boolean; onToggle: () => void; nextId?: string; /** Came here by a link to this subject. */ jump: boolean }

/** One subject of the course path. Opening it shows its lessons, assignments and exams in order. */
export function PathSubject({ courseId, subject: s, number, open, current, onToggle, nextId, jump }: Props) {
  const box = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (!jump) return
    // After the page has gone to its top, as it does for every new address.
    const frame = requestAnimationFrame(() => box.current?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [jump])
  const locked = s.has_access === false
  const done = !locked && s.lessons.length > 0 && s.percent === 100
  const minutes = s.lessons.reduce((sum, l) => sum + l.topics.reduce((n, t) => n + (t.minutes || 0), 0), 0)
  const note = locked
    ? s.amount ? `Pay ${money(s.amount)} to unlock` : 'Payment needed to unlock'
    : [`${s.lessons_done} of ${s.lessons.length} ${s.lessons.length === 1 ? 'lesson' : 'lessons'} done`, minutes ? spent(minutes * 60) : ''].filter(Boolean).join(', ')
  return (
    <li ref={box} className="scroll-mt-20 border-t border-line last:border-b">
      <h3>
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-4 py-5 text-left">
          <span className={`flex size-9 shrink-0 items-center justify-center rounded-full font-semibold ${done ? 'bg-ok-bg text-ok' : locked ? 'bg-neutral-bg text-ink-2' : current ? 'bg-link text-white' : 'bg-lilac text-link-deep'}`}>
            {done ? <Icon name="check" /> : locked ? <Icon name="lock" className="size-[18px]" /> : number}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg leading-snug break-words">{s.title}</span>
            <span className="block font-sans text-[15px] font-normal text-ink-2">{note}</span>
          </span>
          <Icon name="down" className={`size-6 text-ink-2 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </h3>
      {open && (
        <div className="pb-6">
          <Description html text={s.description} title={s.title} className="mb-4 max-w-[65ch] text-ink-2 sm:pl-13" />
          {locked ? (
            <div className="sm:pl-13">{s.subject_access_id && <StudentPayButton subjectAccessId={s.subject_access_id} amount={s.amount} />}</div>
          ) : (
            <Items courseId={courseId} subject={s} nextId={nextId} />
          )}
        </div>
      )}
    </li>
  )
}

function Items({ courseId, subject: s, nextId }: { courseId: string; subject: LearnSubject; nextId?: string }) {
  const base = `/learn/${courseId}`
  // At most 100 of each can exist in a course.
  const assignments = useApi<Page<MyAssignmentRow>>(`/learn/courses/${courseId}/assignments/?subject=${s.id}&page_size=100`)
  const exams = useApi<Page<MyExam>>(`/learn/courses/${courseId}/exams/?subject=${s.id}&page_size=100`)
  const failed = assignments.error || exams.error
  const several = s.lessons.filter((l) => l.state !== 'locked').length > 1
  return (
    <>
      <ol className="ml-[17px] border-l-2 border-line">
        {s.lessons.map((l) =>
          l.state === 'locked' ? (
            <Item key={l.id} title={l.title} note={`Opens after ${l.locked_by}`} locked />
          ) : (
            <li key={l.id}>
              {several && <h4 className="pt-3 pl-8 text-[15px] font-semibold text-ink-2">{l.title}</h4>}
              <ol>
                {l.topics.map((t) => (
                  <Item key={t.id} title={t.title} note={topicNote(t)} done={t.state === 'completed'} next={t.id === nextId} to={`${base}/topics/${t.id}`} action={t.state === 'completed' ? 'Review' : t.state === 'in_progress' ? 'Continue' : t.id === nextId ? 'Start' : 'Open'} />
                ))}
                {l.topics.length === 0 && <Item title={several ? 'No topics yet' : l.title} note={several ? '' : 'No topics yet'} />}
              </ol>
            </li>
          ),
        )}
        {assignments.data?.results.map((a) => {
          const { text, late } = assignmentNote(a)
          return <Item key={a.id} title={a.title} note={`Assignment. ${text}`} late={late} done={a.state === 'graded'} to={`${base}/assignments/${a.id}`} action="Open" />
        })}
        {exams.data?.results.map((e) => (
          <Item key={e.id} title={e.title} note={`Exam. ${examNext(e)}`} locked={e.state === 'locked'} done={e.state === 'finished'} to={`${base}/exams/${e.id}`} action="Open" />
        ))}
      </ol>
      {s.lessons.length === 0 && <p className="pl-13 text-ink-2">No lessons in this subject yet.</p>}
      {Boolean(failed) && (
        <p role="alert" className="mt-3 text-ink-2 sm:pl-13">
          Some assignments or exams could not be loaded.{' '}
          <button type="button" className="link" onClick={() => { void assignments.refetch(); void exams.refetch() }}>
            Try again
          </button>
        </p>
      )}
    </>
  )
}

type ItemProps = { title: string; note: ReactNode; to?: string; action?: string; locked?: boolean; done?: boolean; next?: boolean; late?: boolean }

function Item({ title, note, to, action, locked, done, next, late }: ItemProps) {
  return (
    <li className="relative flex items-center gap-4 py-2.5 pl-8">
      <span aria-hidden className={`absolute top-1/2 -mt-[7px] -left-2 size-3.5 rounded-full border-2 ${locked ? 'border-[#c9c6d8] bg-white' : done ? 'border-ok bg-ok' : next ? 'border-link bg-link' : 'border-link bg-white'}`} />
      <span className="min-w-0 flex-1">
        <span className={`block font-medium break-words ${locked ? 'text-ink-2' : ''}`}>
          {title}
          {done && <span className="sr-only">, done</span>}
        </span>
        {note && <span className={`block text-[15px] ${late ? 'text-bad' : 'text-ink-2'}`}>{note}</span>}
      </span>
      {locked ? (
        <span className="mr-4 text-ink-2">
          <Icon name="lock" />
          <span className="sr-only">Locked</span>
        </span>
      ) : (
        to && (
          <Link to={to} aria-label={`${action}: ${title}`} className={next ? 'btn-solid' : 'btn-soft'}>
            {action}
          </Link>
        )
      )}
    </li>
  )
}

const topicNote = (t: LearnTopic) =>
  [t.minutes ? `${t.minutes} min${t.videos === 1 ? ' video' : ''}` : '', t.videos > 1 || !t.minutes || t.files ? contents(t.videos === 1 && t.minutes ? 0 : t.videos, t.files) : '', t.is_required ? '' : 'optional'].filter(Boolean).join(', ')
