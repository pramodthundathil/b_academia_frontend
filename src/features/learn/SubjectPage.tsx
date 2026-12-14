import { Link, useParams } from 'react-router'
import { Icon } from '../../components/icons'
import { Bar, Ring, StateChip, StateMark } from '../../components/Progress'
import { RichText } from '../../components/RichText'
import { Crumb, Empty } from '../../components/ui'
import { contents } from '../../lib/format'
import type { LearnLesson } from '../../lib/types'
import { useCourse } from './LearnLayout'
import { SubjectWork } from './SubjectWork'

/** The lessons of one subject, in order. */
export default function SubjectPage() {
  const { id, subjectId } = useParams()
  const subject = useCourse().subjects.find((s) => s.id === subjectId)
  if (!subject) return <p className="card text-center">This subject was not found.</p>
  // Open the lesson they are on.
  const here = subject.lessons.find((l) => l.state === 'in_progress') ?? subject.lessons.find((l) => l.state === 'open')
  return (
    <>
      <Crumb to={`/learn/${id}`}>All subjects</Crumb>
      <header className="mt-2 mb-5 flex items-center gap-4">
        <Ring percent={subject.percent} label="Subject progress" />
        <div className="min-w-0">
          <h1 className="text-2xl break-words">{subject.title}</h1>
          {subject.description && <RichText html={subject.description} className="max-w-3xl text-ink-2" />}
        </div>
      </header>
      {subject.lessons.length === 0 && <Empty>No lessons in this subject yet.</Empty>}
      <ol className="space-y-3">
        {subject.lessons.map((l, i) => (
          <li key={l.id}>
            <LessonRow lesson={l} number={i + 1} open={l === here} base={`/learn/${id}/topics`} />
          </li>
        ))}
      </ol>
      <SubjectWork courseId={id!} subjectId={subject.id} />
    </>
  )
}

function LessonRow({ lesson: l, number, open, base }: { lesson: LearnLesson; number: number; open: boolean; base: string }) {
  const n = l.topics.length
  if (l.state === 'locked') {
    return (
      <div className="card flex items-center gap-4 bg-neutral-bg">
        <StateMark state="locked" />
        <div className="min-w-0">
          <h2 className="text-base break-words text-ink-2">
            {number}. {l.title}
          </h2>
          <p className="text-ink-2">Complete {l.locked_by} to open this lesson.</p>
        </div>
      </div>
    )
  }
  return (
    <details open={open} className="card group p-0">
      <summary className="flex cursor-pointer list-none items-center gap-4 p-5">
        <StateMark state={l.state} number={number} />
        <div className="min-w-0 flex-1">
          <h2 className="text-base break-words">{l.title}</h2>
          <p className="text-ink-2">
            {n} {n === 1 ? 'topic' : 'topics'}
          </p>
        </div>
        <div className="hidden w-32 sm:block">
          <Bar percent={l.percent} label={`${l.title} progress`} />
        </div>
        <StateChip state={l.state} />
        <Icon name="down" className="size-5 text-ink-2 transition group-open:rotate-180" />
      </summary>
      <div className="border-t border-line px-5 pb-3">
        <RichText html={l.description} className="max-w-3xl pt-3" />
        {n === 0 && <p className="py-4 text-ink-2">Nothing here yet.</p>}
        <ul className="divide-y divide-line">
          {l.topics.map((t) => (
            <li key={t.id}>
              <Link to={`${base}/${t.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-canvas">
                <StateMark state={t.state} small />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium break-words">{t.title}</span>
                  <span className="block text-xs text-ink-2">
                    {[contents(t.videos, t.files), t.minutes && `${t.minutes} min`, !t.is_required && 'optional'].filter(Boolean).join(', ')}
                  </span>
                </span>
                <Icon name="next" className="size-5 text-ink-2" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}
