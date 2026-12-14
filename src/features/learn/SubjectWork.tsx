import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { IconName } from '../../components/icons'
import { Icon } from '../../components/icons'
import { Panel } from '../../components/ui'
import { marks, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { MyAssignmentRow, MyExam, Page } from '../../lib/types'
import { AssignmentChip, ExamChip, examNext } from './work'

type Props = {
  courseId: string
  subjectId: string
  layout?: 'grid' | 'stack'
  showEmpty?: boolean
}

/** The assignments of a subject, and the exams that include any of its lessons. */
export function SubjectWork({ courseId, subjectId, layout = 'grid', showEmpty = false }: Props) {
  const apiBase = `/learn/courses/${courseId}`
  // At most 100 of each can exist.
  const assignments = useApi<Page<MyAssignmentRow>>(`${apiBase}/assignments/?subject=${subjectId}&page_size=100`)
  const exams = useApi<Page<MyExam>>(`${apiBase}/exams/?subject=${subjectId}&page_size=100`)

  const loading = !assignments.data && !assignments.error && !exams.data && !exams.error
  if (loading) {
    if (!showEmpty) return null
    return (
      <div role="status" aria-label="Loading assignments and exams" className="card space-y-3">
        <div className="shade h-4 w-32" />
        <div className="shade h-10" />
        <div className="shade h-10" />
      </div>
    )
  }

  const assignmentCount = assignments.data?.count ?? 0
  const examCount = exams.data?.count ?? 0

  if (!assignmentCount && !examCount) {
    if (!showEmpty) return null
    return (
      <Panel title="Assessments" icon="exam">
        <p className="px-5 py-4 text-sm text-ink-2">No assignments or exams have been added to this subject yet.</p>
      </Panel>
    )
  }

  const wrapperClass = layout === 'stack' ? 'space-y-4' : 'mt-8 grid gap-6 xl:grid-cols-2'

  return (
    <div className={wrapperClass}>
      {assignments.data && assignmentCount > 0 && (
        <Panel
          title={`Assignments (${assignmentCount})`}
          icon="pencil"
          action={
            <Link to={`/learn/${courseId}/assignments`} className="link text-xs">
              All
            </Link>
          }
        >
          <ul className="divide-y divide-line">
            {assignments.data.results.map((a) => {
              const meta = [
                a.lesson && a.lesson,
                a.due_at ? `Due ${when(a.due_at)}` : 'Open any time',
                a.marks !== null ? `${marks(a.marks)} / ${a.max_marks}` : `${a.max_marks} marks`,
              ]
                .filter(Boolean)
                .join(' • ')
              return (
                <Row
                  key={a.id}
                  to={`/learn/${courseId}/assignments/${a.id}`}
                  title={a.title}
                  note={meta}
                  chip={<AssignmentChip assignment={a} />}
                />
              )
            })}
          </ul>
        </Panel>
      )}
      {exams.data && examCount > 0 && (
        <Panel
          title={`Exams (${examCount})`}
          icon="exam"
          action={
            <Link to={`/learn/${courseId}/exams`} className="link text-xs">
              All
            </Link>
          }
        >
          <ul className="divide-y divide-line">
            {exams.data.results.map((e) => (
              <Row
                key={e.id}
                to={`/learn/${courseId}/exams/${e.id}`}
                title={e.title}
                note={examNext(e)}
                subNote={`${e.questions_count} ${e.questions_count === 1 ? 'question' : 'questions'} • ${e.duration_minutes} min • Pass ${e.pass_percentage}%`}
                chip={<ExamChip exam={e} />}
                icon={e.state === 'locked' ? 'lock' : undefined}
              />
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}

function Row({
  to,
  title,
  note,
  subNote,
  chip,
  icon,
}: {
  to: string
  title: string
  note: string
  subNote?: string
  chip: ReactNode
  icon?: IconName
}) {
  return (
    <li>
      <Link to={to} className="flex items-start gap-3 px-5 py-3.5 transition hover:bg-canvas">
        {icon && <Icon name={icon} className="mt-0.5 size-4 text-ink-2" />}
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words text-ink">{title}</span>
          <span className="mt-0.5 block text-xs text-ink-2">{note}</span>
          {subNote && <span className="mt-0.5 block text-[11px] text-ink-2">{subNote}</span>}
        </span>
        <span className="shrink-0">{chip}</span>
      </Link>
    </li>
  )
}
