import { due, marks, when } from '../../lib/format'
import type { ExamActivity, MyAssignmentRow, MyExam } from '../../lib/types'

const GOOD = 'bg-ok-bg text-ok'
const WAIT = 'bg-warn-bg text-warn'
const BAD = 'bg-bad-bg text-bad'
const NEW = 'bg-lilac text-link'
const QUIET = 'bg-neutral-bg text-neutral'

function Chip({ text, style }: { text: string; style: string }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}>{text}</span>
}

const ASSIGNMENT: Record<MyAssignmentRow['state'], [string, string]> = {
  todo: ['To do', NEW],
  draft: ['Started', WAIT],
  closed: ['Closed', BAD],
  submitted: ['Handed in', WAIT],
  returned: ['Do again', BAD],
  graded: ['Marked', GOOD],
}

export function AssignmentChip({ assignment: a }: { assignment: MyAssignmentRow }) {
  const late = a.due_at && new Date(a.due_at) < new Date() && (a.state === 'todo' || a.state === 'draft')
  const [text, style] = late ? ['Overdue', BAD] : ASSIGNMENT[a.state]
  return <Chip text={text} style={style} />
}

/** One line on where an assignment stands. */
export function assignmentNote(a: MyAssignmentRow): { text: string; late: boolean } {
  if (a.state === 'graded') return { text: `Marked, ${marks(a.marks)} of ${a.max_marks}`, late: false }
  if (a.state !== 'todo' && a.state !== 'draft') return { text: ASSIGNMENT[a.state][0], late: a.state !== 'submitted' }
  return a.due_at ? due(a.due_at) : { text: 'Open any time', late: false }
}

const EXAM: Record<MyExam['state'], [string, string]> = {
  locked: ['Locked', QUIET],
  open: ['Ready to start', NEW],
  request: ['Apply for exam', NEW],
  requested: ['Pending approval', WAIT],
  declined: ['Ask again', BAD],
  scheduled: ['Scheduled', GOOD],
  ready: ['Ready to start', NEW],
  missed: ['Missed', BAD],
  cooldown: ['Reattend wait', WAIT],
  in_progress: ['In progress', WAIT],
  awaiting: ['Being marked', WAIT],
  finished: ['Finished', GOOD],
}

export function ExamChip({ exam }: { exam: MyExam }) {
  const [text, style] = EXAM[exam.state]
  return <Chip text={text} style={style} />
}

export function reattendStatus(e: MyExam): string {
  if (!e.last_attended_at) {
    return `Available ${e.reattend_wait_days} days after your first attempt.`
  }
  if (e.can_reattend) {
    return `Available now (last attended ${when(e.last_attended_at)}).`
  }
  if (e.reattend_available_at && new Date(e.reattend_available_at) > new Date()) {
    return `Available on ${when(e.reattend_available_at)} (${e.reattend_wait_days} days after ${when(e.last_attended_at)}).`
  }
  return `Last attended ${when(e.last_attended_at)}.`
}

/** One line on what the student should do next. */
export function examNext(e: MyExam): string {
  const first = e.missing[0]
  switch (e.state) {
    case 'locked':
      return first ? `Complete ${first.title}${e.missing.length > 1 ? ` and ${e.missing.length - 1} more` : ''} to open this exam.` : 'Not open yet.'
    case 'open':
      return e.best ? 'You can reattend this exam now.' : 'You have completed every lesson in this exam.'
    case 'request':
      return 'Choose a date and time to apply. Your application will be approved automatically.'
    case 'requested':
      return `You requested to reschedule for ${when(e.attempt?.wanted_at ?? null)}. Waiting for approval.`
    case 'declined':
      return `Your reschedule request was declined: ${e.attempt?.reply}`
    case 'scheduled':
      return `Scheduled for ${when(e.attempt?.opens_at ?? null)}. You must start within 30 minutes of this time.`
    case 'ready':
      return `Exam is open. Start before ${when(e.attempt?.closes_at ?? null)}.`
    case 'missed':
      return 'You missed the 30-minute start window. Request a reschedule for approval.'
    case 'cooldown':
      return `Reattend will be available after ${e.reattend_wait_days} days, on ${when(e.reattend_available_at)}.`
    case 'in_progress':
      return `Time ends ${when(e.attempt?.ends_at ?? null)}.`
    case 'awaiting':
      return e.can_reattend
        ? 'Your written answers are being marked. You can also reattend now.'
        : 'Your written answers are being marked.'
    default:
      if (e.can_reattend) return 'You can reattend this exam now.'
      if (e.reattend_available_at) return `You have taken this exam. Reattend available on ${when(e.reattend_available_at)}.`
      return 'You have taken this exam.'
  }
}

export function activitySummary(a: ExamActivity): string {
  const parts: string[] = []
  const d = a.details ?? {}
  if (typeof d.opens_at === 'string' && d.opens_at) parts.push(`Window: ${when(d.opens_at)}`)
  else if (typeof d.wanted_at === 'string' && d.wanted_at) parts.push(`Requested: ${when(d.wanted_at)}`)
  if (typeof d.previous_opens_at === 'string' && d.previous_opens_at) parts.push(`Previous: ${when(d.previous_opens_at)}`)
  if (d.score !== undefined && d.score !== null && d.max_score !== undefined && d.max_score !== null) {
    parts.push(`Score: ${marks(String(d.score))} / ${marks(String(d.max_score))}${d.percent !== undefined ? ` (${d.percent}%)` : ''}`)
  }
  return parts.join(' · ')
}

export function ExamActivityList({ activities, empty = 'No activities recorded yet.' }: { activities: ExamActivity[]; empty?: string }) {
  if (!activities.length) return <p className="text-ink-2">{empty}</p>
  return (
    <ul className="divide-y divide-line">
      {activities.map((a) => {
        const summary = activitySummary(a)
        return (
          <li key={a.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">{a.action_label}</span>
              <span className="text-xs text-ink-2">{when(a.created_at)}</span>
            </div>
            {(a.actor || summary) && (
              <p className="mt-0.5 text-xs text-ink-2">
                {a.actor ? `By ${a.actor}` : 'System'}
                {summary ? ` · ${summary}` : ''}
              </p>
            )}
            {a.note && <p className="mt-1 text-sm text-ink-2">{a.note}</p>}
          </li>
        )
      })}
    </ul>
  )
}
