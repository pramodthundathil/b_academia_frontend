import { Outlet, useLocation, useParams, useSearchParams } from 'react-router'
import { useArrival } from '../../lib/motion'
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
  const { pathname } = useLocation()
  const part = pathname.split('/')[3]
  const page = useArrival<HTMLDivElement>(`${pathname}?${params.get('tab') ?? ''}`)
  return (
    <>
      {id !== '-' && <CourseNav id={id} isHome={!part} tab={TAB[part] ?? params.get('tab') ?? 'curriculum'} />}
      <div ref={page}>
        <Outlet />
      </div>
    </>
  )
}
