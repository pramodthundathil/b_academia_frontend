import { Outlet, useLocation, useParams, useSearchParams } from 'react-router'
import { CourseNav } from './CourseNav'

const TAB: Record<string, string> = {
  assignments: 'assignments',
  submissions: 'assignments',
  exams: 'exams',
  attempts: 'exams',
  students: 'students',
  live: 'live',
}

/** Keeps the course's own menu on every screen inside it. */
export default function CourseLayout() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const part = useLocation().pathname.split('/')[3]
  return (
    <>
      {id !== '-' && <CourseNav id={id} tab={TAB[part] ?? params.get('tab') ?? 'curriculum'} />}
      <Outlet />
    </>
  )
}
