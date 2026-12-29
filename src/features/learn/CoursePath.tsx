import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Description } from '../../components/Description'
import { Icon } from '../../components/icons'
import type { Kind } from '../../components/Kind'
import { classKind, KindLabel, KindTile } from '../../components/Kind'
import { Badge } from '../../components/ui'
import { contents, liveMark, money, spent } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { LearnSubject, LearnTopic, MyAssignmentRow, MyExam, Page } from '../../lib/types'
import { classAction, classNote, useOpenClasses } from './openClasses'
import { StudentPayButton } from './StudentPayButton'
import { AssignmentChip, assignmentNote, ExamChip, examNext } from './work'

type Props = { courseId: string; subject: LearnSubject; number: number; open: boolean; current: boolean; onToggle: () => void; nextId?: string; /** Came here by a link to this subject. */ jump: boolean }

/** One subject of the course path. Opening it shows its lessons, live classes, assignments and exams in order. */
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

/** A card for each lesson, with the classes running now first, then one for assignments and one for exams. */
function Items({ courseId, subject: s, nextId }: { courseId: string; subject: LearnSubject; nextId?: string }) {
  const base = `/learn/${courseId}`
  // At most 100 of each can exist in a course.
  const assignments = useApi<Page<MyAssignmentRow>>(`/learn/courses/${courseId}/assignments/?subject=${s.id}&page_size=100`)
  const exams = useApi<Page<MyExam>>(`/learn/courses/${courseId}/exams/?subject=${s.id}&page_size=100`)
  const classes = useOpenClasses(courseId, `status=live&subject=${s.id}`, 20)
  const live = classes.data?.results ?? []
  const work = assignments.data?.results ?? []
  const tests = exams.data?.results ?? []
  const failed = assignments.error || exams.error || classes.error
  return (
    <div className="space-y-4">
      {s.lessons.map((l, i) => {
        if (l.state === 'locked') return <Group key={l.id} kind="lesson" label={`Lesson ${i + 1}`} title={l.title} side={<><Icon name="lock" className="size-4" /> Opens after {l.locked_by}</>} />
        const here = live.filter((lc) => lc.lesson === l.id)
        return (
          <Group key={l.id} kind="lesson" label={`Lesson ${i + 1}`} title={l.title} side={l.topics.length > 0 && `${l.topics.filter((t) => t.state === 'completed').length} of ${l.topics.length} done`}>
            {here.length > 0 && (
              <>
                <Caption>Live now</Caption>
                <ul className="divide-y divide-line">
                  {here.map((lc) => (
                    <Row key={lc.id} mark={<KindTile kind={classKind(lc)} />} label={<KindLabel kind={classKind(lc)} />} title={lc.title} note={classNote(lc)} badge={classKind(lc) === 'live' && <Badge value={lc.status} />} to={`${base}/live/${lc.id}`} action={classAction(lc)} main={lc.can_join} tint={liveMark(lc.status)} />
                  ))}
                </ul>
                <Caption>Topics</Caption>
              </>
            )}
            <ul className="divide-y divide-line">
              {l.topics.map((t) => (
                <Row
                  key={t.id}
                  mark={<TopicMark topic={t} next={t.id === nextId} />}
                  title={t.title}
                  note={topicNote(t)}
                  to={`${base}/topics/${t.id}`}
                  action={t.state === 'completed' ? 'Review' : t.state === 'in_progress' ? 'Continue' : t.id === nextId ? 'Start' : 'Open'}
                  main={t.id === nextId}
                />
              ))}
              {l.topics.length === 0 && <li className="px-4 py-3.5 text-ink-2 sm:px-5">No topics yet</li>}
            </ul>
          </Group>
        )
      })}
      {s.lessons.length === 0 && <p className="text-ink-2">No lessons in this subject yet.</p>}
      {work.length + tests.length > 0 && (
        <div className={`grid items-start gap-4 pt-2 ${work.length && tests.length ? 'sm:grid-cols-2' : ''}`}>
          {work.length > 0 && (
            <WorkCard kind="assignment" title="Assignments" count={work.length} look="border-[#f3ccd5] [&>header]:bg-[#fff1f4]">
              {work.map((a) => {
                const { text, late } = assignmentNote(a)
                return <WorkRow key={a.id} title={a.title} note={text} late={late} chip={<AssignmentChip assignment={a} />} to={`${base}/assignments/${a.id}`} />
              })}
            </WorkCard>
          )}
          {tests.length > 0 && (
            <WorkCard kind="exam" title="Exams" count={tests.length} look="border-[#c6daf3] [&>header]:bg-[#eef5fe]">
              {tests.map((e) => (
                <WorkRow key={e.id} title={e.title} note={examNext(e)} chip={<ExamChip exam={e} />} to={e.state === 'locked' ? undefined : `${base}/exams/${e.id}`} />
              ))}
            </WorkCard>
          )}
        </div>
      )}
      {Boolean(failed) && (
        <p role="alert" className="text-ink-2">
          Some assignments, exams or live classes could not be loaded.{' '}
          <button type="button" className="link" onClick={() => { void assignments.refetch(); void exams.refetch(); void classes.refetch() }}>
            Try again
          </button>
        </p>
      )}
    </div>
  )
}

function Group({ kind, label, title, side, children }: { kind: Kind; label?: string; title: string; side?: ReactNode; children?: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      <header className={`flex flex-wrap items-center gap-x-3 gap-y-1 bg-canvas px-4 py-3 sm:px-5 ${children ? 'border-b border-line' : ''}`}>
        <KindTile kind={kind} />
        <div className="min-w-0 flex-1">
          {label && <p className="text-xs font-medium text-ink-2">{label}</p>}
          <h4 className="font-semibold break-words">{title}</h4>
        </div>
        {side && <span className="flex items-center gap-1.5 text-sm text-ink-2">{side}</span>}
      </header>
      {children}
    </section>
  )
}

/** Work to hand in or sit: smaller and in its own colour, so it is not taken for a lesson. */
function WorkCard({ kind, title, count, look, children }: { kind: Kind; title: string; count: number; look: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-xl border bg-white ${look}`}>
      <header className="flex items-center gap-2.5 px-3.5 py-2.5">
        <KindTile kind={kind} small />
        <h4 className="flex-1 text-sm font-semibold">{title}</h4>
        <span className="text-xs text-ink-2">{count}</span>
      </header>
      <ul className="divide-y divide-line">{children}</ul>
    </section>
  )
}

function WorkRow({ title, note, late, chip, to }: { title: string; note: string; late?: boolean; chip: ReactNode; to?: string }) {
  const inside = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium break-words group-hover:text-link">{title}</span>
        <span className={`mt-0.5 mb-1.5 block text-xs ${late ? 'text-bad' : 'text-ink-2'}`}>{note}</span>
        {chip}
      </span>
      <Icon name={to ? 'next' : 'lock'} className="size-4 shrink-0 text-ink-2" />
    </>
  )
  const row = 'group flex items-center gap-3 px-3.5 py-3'
  return <li>{to ? <Link to={to} className={`${row} hover:bg-canvas`}>{inside}</Link> : <div className={row}>{inside}</div>}</li>
}

const Caption = ({ children }: { children: ReactNode }) => <h5 className="border-b border-line px-4 pt-4 pb-2 text-sm font-semibold text-ink-2 not-first:border-t sm:px-5">{children}</h5>

function TopicMark({ topic: t, next }: { topic: LearnTopic; next: boolean }) {
  const done = t.state === 'completed'
  return (
    <span className="flex size-9 shrink-0 items-center justify-center">
      <span className={`flex size-6 items-center justify-center rounded-full border-2 ${done ? 'border-ok bg-ok text-white' : next ? 'border-link bg-link text-white' : 'border-[#8f8aa8] bg-white'}`}>
        {done ? <Icon name="check" className="size-4" /> : next && <Icon name="play" className="size-3" />}
      </span>
      {done && <span className="sr-only">Done</span>}
    </span>
  )
}

type RowProps = { mark?: ReactNode; label?: ReactNode; title: string; note: ReactNode; late?: boolean; badge?: ReactNode; to?: string; action: string; /** The one to press now. */ main?: boolean; tint?: string }

function Row({ mark, label, title, note, late, badge, to, action, main, tint = '' }: RowProps) {
  return (
    <li className={`flex items-center gap-3 px-4 py-3.5 sm:px-5 ${tint}`}>
      {mark}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
        <div className="min-w-0 flex-1 basis-44">
          {label}
          <p className="font-medium break-words">{title}</p>
          {note && <p className={`text-[15px] ${late ? 'text-bad' : 'text-ink-2'}`}>{note}</p>}
        </div>
        {badge}
      </div>
      {to ? (
        <Link to={to} aria-label={`${action}: ${title}`} className={`min-w-24 ${main ? 'btn-solid' : 'btn-soft'}`}>
          {action}
        </Link>
      ) : (
        <span className="flex min-w-24 justify-center text-ink-2">
          <Icon name="lock" />
        </span>
      )}
    </li>
  )
}

const topicNote = (t: LearnTopic) =>
  [t.minutes ? `${t.minutes} min${t.videos === 1 ? ' video' : ''}` : '', t.videos > 1 || !t.minutes || t.files ? contents(t.videos === 1 && t.minutes ? 0 : t.videos, t.files) : '', t.is_required ? '' : 'optional'].filter(Boolean).join(', ')
