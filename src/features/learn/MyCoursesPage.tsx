import { Link, Navigate, useSearchParams } from 'react-router'
import { Cover } from '../../components/Brand'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { Bar } from '../../components/Progress'
import { Failed, Loading, PageHead } from '../../components/ui'
import { date } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import type { MyCourse, Page } from '../../lib/types'

export default function MyCoursesPage() {
  const me = useMe()
  const [params] = useSearchParams()
  const { data, error, refetch } = useApi<Page<MyCourse>>('/learn/courses/')
  if (error) return <Failed error={error} retry={refetch} />
  if (!data) return <Loading />
  // With one course there is nothing to choose, unless they came here on purpose.
  const only = data.count === 1 && !params.has('all') ? data.results[0] : null
  if (only?.has_access) return <Navigate to={`/learn/${only.course_id}`} replace />
  return (
    <>
      <PageHead title={`Hello, ${me.user.full_name.split(' ')[0]}`} note="Choose a course to carry on." />
      <DataList<MyCourse> url="/learn/courses/" card={(e) => <CourseCard course={e} />} empty="You are not in any course yet. Your academy will add you." />
    </>
  )
}

function CourseCard({ course: c }: { course: MyCourse }) {
  return (
    <article className={`card flex flex-col overflow-hidden p-0 ${c.has_access ? '' : 'opacity-75'}`}>
      <Cover title={c.course} />
      <div className="flex flex-1 flex-col p-5">
        <h2 className="text-lg break-words">{c.course}</h2>
        {c.description && <p className="mt-1 line-clamp-2 text-ink-2">{c.description}</p>}
        <div className="mt-auto pt-5">
          <Bar percent={c.percent} label={`${c.course} progress`} />
          <p className="mt-2 flex flex-wrap justify-between gap-2 text-ink-2">
            <span>{c.percent}% complete</span>
            <span>{c.has_access ? `Until ${date(c.access_expires_at)}` : 'Closed. Ask your academy.'}</span>
          </p>
          <div className="mt-4 flex gap-2 *:flex-1">
            {c.has_access && (
              <Link to={`/learn/${c.course_id}`} className="btn-main">
                <Icon name="play" className="size-4" /> {c.percent === 0 ? 'Start' : c.percent === 100 ? 'Review' : 'Continue'}
              </Link>
            )}
            <Link to={`/my-scorecards/${c.id}`} className="btn-plain">
              Score card
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
