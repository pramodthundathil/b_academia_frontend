import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Picker } from '../../components/Picker'
import { Modal } from '../../components/ui'
import { courseChoice } from '../../lib/choices'
import type { SubjectRow } from '../../lib/types'

type Named = { id: string; title: string }

/** Filters for a list across courses. A subject brings its course with it. */
export const PLACE = [
  { name: 'course', label: 'Course', source: '/courses/', option: courseChoice, clears: ['subject'] },
  { name: 'subject', label: 'Subject', source: '/subjects/', option: (s: SubjectRow) => ({ value: s.id, label: s.title, note: s.course, also: { course: s.course_id } }) },
]

/** The heading above the rows of one subject. */
export const subjectGroup = (course: Named, subject: Named | null, none: string) => ({
  key: `${course.id} ${subject?.id ?? ''}`,
  title: (
    <>
      {subject?.title ?? none} <span className="font-normal text-ink-2">· {course.title}</span>
    </>
  ),
})

/** The filters in the address now: where new work goes, and where to come back to. */
export function usePlace() {
  const [params] = useSearchParams()
  const back = new URLSearchParams(params)
  back.delete('new')
  return { course: params.get('course') ?? '', subject: params.get('subject') ?? '', query: back.size ? `?${back}` : '' }
}

/** Everything belongs to a course, so that is asked first. */
export function ChooseCourse({ title, onChoose, onClose }: { title: string; onChoose: (courseId: string) => void; onClose: () => void }) {
  const [course, setCourse] = useState('')
  return (
    <Modal title={title} onClose={onClose}>
      <label htmlFor="work-course" className="mb-1.5 block font-medium">
        Which course is it for?
      </label>
      <Picker id="work-course" source="/courses/" option={courseChoice} value={course} onChange={setCourse} />
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn-plain" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn-main" disabled={!course} onClick={() => onChoose(course)}>
          Continue
        </button>
      </div>
    </Modal>
  )
}
