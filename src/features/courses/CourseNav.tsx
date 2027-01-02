import { Link } from 'react-router'
import { SubNav } from '../../components/SubNav'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { CourseDetail } from '../../lib/types'
import { CourseSwitch } from './CourseSwitch'
import { groupsFor } from './tabs'

/** The row under the top bar: everything in one course. Pages about a part of it also start with its name. */
export function CourseNav({ id, tab, isHome }: { id: string; tab: string; /** The page shows the name itself. */ isHome?: boolean }) {
  const can = useCan()
  const allowed = can('course.view')
  const { data: course, error } = useApi<CourseDetail>(allowed ? `/courses/${id}/` : null)
  if (!allowed || error) return null
  return (
    <>
      <SubNav tabs={groupsFor(can).map((g) => ({ label: g.label, icon: g.icon, to: `/courses/${id}?tab=${g.tabs[0].key}`, active: g.tabs.some((t) => t.key === tab) }))} />
      {!isHome && (
        <div className="mb-4 flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2">
          <Link to={`/courses/${id}?tab=${tab}`} className="min-w-0 font-display text-base font-semibold break-words hover:text-link">
            {course?.title ?? 'Course'}
          </Link>
          <CourseSwitch id={id} tab={tab} />
        </div>
      )}
    </>
  )
}
