import { Link, Outlet, useLocation, useOutletContext, useParams } from 'react-router'
import type { IconName } from '../../components/icons'
import { SubNav } from '../../components/SubNav'
import { Failed, Loading } from '../../components/ui'
import { date } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { LearnCourse, MyCourse, Page } from '../../lib/types'

const TABS: [part: string, label: string, icon: IconName][] = [
  ['', 'Lessons', 'layers'],
  ['live', 'Live classes', 'video'],
  ['assignments', 'Assignments', 'pencil'],
  ['exams', 'Exams', 'exam'],
  ['progress', 'My progress', 'chart'],
  ['files', 'Course files', 'folder'],
  ['scorecard', 'Score card', 'award'],
]

/** Everything inside one course: the strip under the top bar, and the course itself for each page. */
export default function LearnLayout() {
  const { id } = useParams()
  const { pathname } = useLocation()
  const course = useApi<LearnCourse>(`/learn/courses/${id}/`)
  const { data: mine } = useApi<Page<MyCourse>>('/learn/courses/?page_size=100')
  const c = course.data
  if (!c) {
    if (!course.error) return <Loading />
    return (
      <>
        <Failed error={course.error} retry={course.refetch} />
        <p className="mt-4 text-center">
          <Link to="/" className="link">My courses</Link>
        </p>
      </>
    )
  }
  const base = `/learn/${id}`
  const part = pathname.slice(base.length + 1).split('/')[0]
  const here = part === 'attempts' ? 'exams' : TABS.some(([key]) => key === part) ? part : ''
  return (
    <>
      <SubNav
        title={c.title}
        courses={mine?.results.filter((e) => e.has_access).map((e) => ({ id: e.id, title: e.course, to: `/learn/${e.course_id}`, note: `${e.percent}% complete` }))}
        all={{ label: 'All my courses', to: '/?all' }}
        tabs={TABS.map(([part, label, icon]) => ({ label, icon, to: part ? `${base}/${part}` : base, active: here === part }))}
      >
        <span className="ml-auto hidden text-xs text-ink-2 xl:block">Access until {date(c.access_expires_at)}</span>
      </SubNav>
      <Outlet context={c} />
    </>
  )
}

export const useCourse = () => useOutletContext<LearnCourse>()
