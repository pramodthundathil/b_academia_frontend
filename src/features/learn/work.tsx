import { when } from '../../lib/format'
import type { MyAssignmentRow, MyExam } from '../../lib/types'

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

const EXAM: Record<MyExam['state'], [string, string]> = {
  locked: ['Locked', QUIET],
  open: ['Ready to start', NEW],
  request: ['Ask for a time', NEW],
  requested: ['Time requested', WAIT],
  declined: ['Ask again', BAD],
  scheduled: ['Time agreed', WAIT],
  ready: ['Ready to start', NEW],
  missed: ['Missed', BAD],
  in_progress: ['In progress', WAIT],
  awaiting: ['Being marked', WAIT],
  finished: ['Finished', GOOD],
}

export function ExamChip({ exam }: { exam: MyExam }) {
  const [text, style] = EXAM[exam.state]
  return <Chip text={text} style={style} />
}

/** One line on what the student should do next. */
export function examNext(e: MyExam): string {
  const first = e.missing[0]
  switch (e.state) {
    case 'locked':
      return first ? `Complete ${first.title}${e.missing.length > 1 ? ` and ${e.missing.length - 1} more` : ''} to open this exam.` : 'Not open yet.'
    case 'open':
      return e.best ? 'You can take it again.' : 'You have completed every lesson in this exam.'
    case 'request':
      return 'Ask your academy for a time to take it.'
    case 'requested':
      return `You asked for ${when(e.attempt?.wanted_at ?? null)}. Waiting for your academy to agree.`
    case 'declined':
      return `Your request was declined: ${e.attempt?.reply}`
    case 'scheduled':
      return `Starts ${when(e.attempt?.opens_at ?? null)}.`
    case 'ready':
      return `Start before ${when(e.attempt?.closes_at ?? null)}.`
    case 'missed':
      return 'You missed the agreed time. Ask for another.'
    case 'in_progress':
      return `Time ends ${when(e.attempt?.ends_at ?? null)}.`
    case 'awaiting':
      return 'Your written answers are being marked.'
    default:
      return 'You have taken this exam.'
  }
}
