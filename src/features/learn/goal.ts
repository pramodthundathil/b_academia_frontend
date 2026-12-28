import { spent } from '../../lib/format'
import type { LearnLesson, LearnSubject } from '../../lib/types'

/** What finishing this lesson takes and opens: "43 min to unlock Object-Oriented Python". */
export function goalOf(subject: LearnSubject, lesson: LearnLesson): string {
  const left = lesson.topics.filter((t) => t.is_required && t.state !== 'completed')
  if (!left.length) return 'Lesson complete'
  const minutes = left.reduce((sum, t) => sum + (t.minutes || 0), 0)
  const amount = minutes ? spent(minutes * 60) : `${left.length} ${left.length === 1 ? 'topic' : 'topics'}`
  const waiting = subject.lessons.find((l) => l.state === 'locked' && l.locked_by === lesson.title)
  return waiting ? `${amount} to unlock ${waiting.title}` : `${amount} left in this lesson`
}
