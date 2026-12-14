import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/icons'
import { when } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { MyAssignmentRow, MyExam, Page } from '../../lib/types'
import { AssignmentChip, ExamChip, examNext } from './work'

/** The assignments of a subject, and the exams that include any of its lessons. */
export function SubjectWork({ courseId, subjectId }: { courseId: string; subjectId: string }) {
  const url = `/learn/courses/${courseId}`
  // At most 100 of each can exist.
  const { data: assignments } = useApi<Page<MyAssignmentRow>>(`${url}/assignments/?subject=${subjectId}&page_size=100`)
  const { data: exams } = useApi<Page<MyExam>>(`${url}/exams/?subject=${subjectId}&page_size=100`)
  return (
    <div className="mt-8 grid gap-6 xl:grid-cols-2">
      {assignments && assignments.count > 0 && (
        <Section title="Assignments">
          {assignments.results.map((a) => (
            <Row key={a.id} to={`${url}/assignments/${a.id}`} title={a.title} note={a.due_at ? `Due ${when(a.due_at)}` : 'Open any time'} chip={<AssignmentChip assignment={a} />} />
          ))}
        </Section>
      )}
      {exams && exams.count > 0 && (
        <Section title="Exams">
          {exams.results.map((e) => (
            <Row key={e.id} to={`${url}/exams/${e.id}`} title={e.title} note={examNext(e)} chip={<ExamChip exam={e} />} locked={e.state === 'locked'} />
          ))}
        </Section>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2 className="text-lg">{title}</h2>
      <ul className="divide-y divide-line">{children}</ul>
    </section>
  )
}

function Row({ to, title, note, chip, locked }: { to: string; title: string; note: string; chip: ReactNode; locked?: boolean }) {
  return (
    <li>
      <Link to={to.replace('/learn/courses/', '/learn/')} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-canvas">
        {locked && <Icon name="lock" className="size-5 text-ink-2" />}
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{title}</span>
          <span className="block text-xs text-ink-2">{note}</span>
        </span>
        {chip}
      </Link>
    </li>
  )
}
