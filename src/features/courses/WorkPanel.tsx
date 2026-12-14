import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Loaded } from '../../components/ui'
import { when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Assignment, Exam, Page } from '../../lib/types'

type Named = { id: string; title: string }

/** In the curriculum builder: the subject's assignments, and the exams that cover this part. */
export function WorkPanel({ courseId, subject, lesson }: { courseId: string; subject: Named; lesson?: Named }) {
  const can = useCan()
  const base = `/courses/${courseId}`
  const about = `?subject=${subject.id}${lesson ? `&lesson=${lesson.id}` : ''}`
  return (
    <>
      {can('assignment.view') && (
        <Panel title="Assignments" note={`Students can open these any time while they study ${subject.title}.`} add={can('assignment.create') && { label: 'Add assignment', to: `${base}/assignments/new${about}` }}>
          <Assignments base={base} subjectId={subject.id} />
        </Panel>
      )}
      {can('exam.view') && (
        <Panel
          title="Exams"
          note={lesson ? `Exams that include ${lesson.title}. An exam opens when a student completes every lesson in it.` : 'An exam can include several lessons. It opens when a student completes all of them.'}
          add={can('exam.create') && { label: 'Add exam', to: `${base}/exams/new${about}` }}
        >
          <Exams base={base} query={lesson ? `lesson=${lesson.id}` : `subject=${subject.id}`} />
        </Panel>
      )}
    </>
  )
}

function Panel({ title, note, add, children }: { title: string; note: string; add: false | { label: string; to: string }; children: ReactNode }) {
  return (
    <section className="card">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">{title}</h2>
        {add && (
          <Link to={add.to} className="btn-main">
            {add.label}
          </Link>
        )}
      </header>
      <p className="text-ink-2">{note}</p>
      {children}
    </section>
  )
}

// A subject holds at most 100 assignments, and a course at most 100 exams.
function Assignments({ base, subjectId }: { base: string; subjectId: string }) {
  const query = useApi<Page<Assignment>>(`/assignments/?subject=${subjectId}&page_size=100`)
  return (
    <Loaded query={query}>
      {({ results }) =>
        results.length === 0 ? (
          <p className="mt-4">No assignments in this subject yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {results.map((a) => (
              <Row key={a.id} to={`${base}/assignments/${a.id}`} title={a.title} hidden={!a.is_published} facts={[a.lesson_title, a.due_at && `due ${when(a.due_at)}`, `${a.max_marks} marks`]} waiting={a.to_mark ? `${a.to_mark} to mark` : ''} />
            ))}
          </ul>
        )
      }
    </Loaded>
  )
}

function Exams({ base, query: filter }: { base: string; query: string }) {
  const query = useApi<Page<Exam>>(`/exams/?${filter}&page_size=100`)
  return (
    <Loaded query={query}>
      {({ results }) =>
        results.length === 0 ? (
          <p className="mt-4">No exams here yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {results.map((e) => (
              <Row
                key={e.id}
                to={`${base}/exams/${e.id}`}
                title={e.title}
                hidden={!e.is_published}
                facts={[`${e.lessons.length} ${e.lessons.length === 1 ? 'lesson' : 'lessons'}`, `${e.questions_count} ${e.questions_count === 1 ? 'question' : 'questions'}`, `${e.duration_minutes} min`]}
                waiting={[e.requests && `${e.requests} asking for a time`, e.to_mark && `${e.to_mark} to mark`].filter(Boolean).join(', ')}
              />
            ))}
          </ul>
        )
      }
    </Loaded>
  )
}

function Row({ to, title, hidden, facts, waiting }: { to: string; title: string; hidden: boolean; facts: (string | null | false)[]; waiting: string }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
      <div className="min-w-0">
        <Link to={to} className="link break-words">
          {title}
        </Link>
        <p className="text-xs text-ink-2">{[hidden && 'Hidden', ...facts].filter(Boolean).join(', ')}</p>
      </div>
      {waiting && <span className="text-xs font-medium text-warn">{waiting}</span>}
    </li>
  )
}
