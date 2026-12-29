import { SubNav } from '../../components/SubNav'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Course, CourseDetail, Page } from '../../lib/types'

/** The row under the top bar: everything in one course. */
export function CourseNav({ id, tab }: { id: string; tab: string }) {
  const can = useCan()
  const allowed = can('course.view')
  const { data: course, error } = useApi<CourseDetail>(allowed ? `/courses/${id}/` : null)
  const { data: others } = useApi<Page<Course>>(allowed ? '/courses/?page_size=50&ordering=title' : null)
  if (!allowed || error) return null
  const tabs = [
    ['curriculum', 'Curriculum'],
    ['materials', 'Materials'],
    ...(can('live.view') ? [['live', 'Live classes']] : []),
    ...(can('live.attendance_view') ? [['attendance', 'Attendance']] : []),
    ...(can('assignment.view') ? [['assignments', 'Assignments']] : []),
    ...(can('exam.view') ? [['exams', 'Exams']] : []),
    ...(can('progress.view_students') ? [['students', 'Student progress']] : []),
    ...(can('scorecard.view') ? [['scorecards', 'Score cards']] : []),
    ...(can('enrollment.view') ? [['enrolments', 'Enrolments']] : []),
    ['plans', 'Fee plans'],
    ['trainers', 'Trainers'],
    ['about', 'About'],
  ]
  return (
    <SubNav
      title={course?.title ?? 'Course'}
      courses={others?.results.map((o) => ({ id: o.id, title: o.title, to: `/courses/${o.id}?tab=${tab}` }))}
      all={{ label: 'All courses', to: '/courses' }}
      tabs={tabs.map(([key, label]) => ({ label, to: `/courses/${id}?tab=${key}`, active: tab === key }))}
    />
  )
}
