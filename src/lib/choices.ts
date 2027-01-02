import type { Course, LessonRow, Option, SubjectRow, TopicRow } from './types'

/** One row of a dropdown. `also` sets other filters with it; `to` makes it a link. */
export type Choice = Option & { note?: string; also?: Record<string, string>; to?: string }

/** How many rows a dropdown asks for at a time. Typing finds the rest. */
export const FEW = 3

// Typing also finds a course by its category, so that is shown too.
export const courseChoice = (c: Course): Choice => ({ value: c.id, label: c.title, note: c.category_name })
export const subjectChoice = (s: SubjectRow): Choice => ({ value: s.id, label: s.title })
export const lessonChoice = (l: LessonRow): Choice => ({ value: l.id, label: l.title })
export const topicChoice = (t: TopicRow): Choice => ({ value: t.id, label: t.title })
export const namedChoice = (r: { id: string; name: string }): Choice => ({ value: r.id, label: r.name })

/** Adds to an address that may have a question mark already. */
export const withQuery = (source: string, query: string) => `${source}${source.includes('?') ? '&' : '?'}${query}`
