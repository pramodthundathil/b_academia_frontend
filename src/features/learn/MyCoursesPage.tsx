import { Link, Navigate, useSearchParams } from 'react-router'
import { Cover } from '../../components/Brand'
import { DataList } from '../../components/DataList'
import { Icon } from '../../components/icons'
import { Bar } from '../../components/Progress'
import { Badge, Failed, Loading, PageHead, Panel } from '../../components/ui'
import { liveMark, date, money, when } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useMe } from '../../lib/session'
import type { MyCourse, MyLiveClass, Page } from '../../lib/types'
import { StudentPayButton } from './StudentPayButton'
import { Updates } from './Updates'

export default function MyCoursesPage() {
  const me = useMe()
  const [params] = useSearchParams()
  const { data, error, refetch } = useApi<Page<MyCourse>>('/learn/courses/')
  if (error) return <Failed error={error} retry={refetch} />
  if (!data) return <Loading />
  // With one course there is nothing to choose, unless they came here on purpose.
  const only = data.count === 1 && !params.has('all') ? data.results[0] : null
  if (only?.has_access && only.payment_status !== 'partial') return <Navigate to={`/learn/${only.course_id}`} replace />
  return (
    <>
      <PageHead title={`Hello, ${me.user.full_name.split(' ')[0]}`} note="Choose a course to carry on." />
      <Updates className="mb-6" />
      <UpcomingLiveClasses />
      <DataList<MyCourse> url="/learn/courses/" card={(e) => <CourseCard course={e} />} empty="You are not in any course yet. Your academy will add you." />
    </>
  )
}

function UpcomingLiveClasses() {
  const { data } = useApi<Page<MyLiveClass>>('/learn/live-classes/?ordering=-scheduled&page_size=6')
  const items = data?.results.filter((lc) => lc.status === 'live' || lc.status === 'scheduled') ?? []
  if (!items.length) return null
  return (
    <Panel title="Upcoming & live classes" icon="video" className="mb-6">
      <ul className="divide-y divide-line">
        {items.map((lc) => (
          <li key={lc.id} className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3 ${liveMark(lc.status)}`}>
            <div className="min-w-0">
              <p className="font-medium break-words">
                {lc.title}
              </p>
              <p className="text-xs text-ink-2">
                {lc.course_title} · {lc.lesson_title}
                {lc.topic_title ? ` · ${lc.topic_title}` : ''} · {when(lc.scheduled_at)}
              </p>
              {lc.is_locked && <p className="mt-1 text-xs text-ink-2">{lc.lock_reason}</p>}
            </div>
            <div className="flex items-center gap-2">
              {lc.is_locked ? (
                <>
                  <Badge value={lc.status} />
                  <Badge value="ended">Closed</Badge>
                </>
              ) : (
                <>
                  <Badge value={lc.status} />
                  <Link to={`/learn/${lc.course}/live/${lc.id}`} className={lc.can_join ? 'btn-main' : 'btn-plain'}>
                    {lc.can_join ? 'Join live class' : 'Open'}
                  </Link>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function CourseCard({ course: c }: { course: MyCourse }) {
  const deleted = Boolean(c.course_deleted)
  const pendingCourse = !deleted && c.access_scope === 'course' && c.payment_status === 'pending' && c.status === 'active'
  return (
    <article className={`card flex flex-col overflow-hidden p-0 ${!deleted && (c.has_access || pendingCourse) ? '' : 'opacity-75'}`}>
      <Cover title={c.course} image={c.image} />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg break-words">{c.course}</h2>
          {deleted ? (
            <span className="badge bg-ink/10 text-ink-2">Withdrawn</span>
          ) : (
            (c.payment_status === 'pending' || c.payment_status === 'partial') && <Badge value={c.payment_status} />
          )}
        </div>
        {c.description && <p className="mt-1 line-clamp-2 text-ink-2">{c.description}</p>}
        {c.access_scope === 'subjects' && c.subject_accesses.length > 0 && (
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-canvas/50 px-3">
            {c.subject_accesses.map((sa) => (
              <li key={sa.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="min-w-0 font-medium break-words">
                  {sa.subject}
                  {sa.payment_status === 'pending' && Number(sa.amount) > 0 && (
                    <span className="block text-xs font-normal text-ink-2">{money(sa.amount, c.currency)}</span>
                  )}
                </span>
                {sa.payment_status === 'pending' && c.status === 'active' ? (
                  <StudentPayButton subjectAccessId={sa.id} label="Pay & unlock" />
                ) : (
                  <Badge value={sa.payment_status} />
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto pt-5">
          <Bar percent={c.percent} label={`${c.course} progress`} />
          <p className="mt-2 flex flex-wrap justify-between gap-2 text-ink-2">
            <span>{c.percent}% complete</span>
            <span>
              {deleted
                ? 'Course withdrawn'
                : c.has_access
                  ? `Until ${date(c.access_expires_at)}`
                  : pendingCourse
                    ? 'Pay to unlock access'
                    : 'Closed. Ask your academy.'}
            </span>
          </p>
          <div className="mt-4 flex flex-wrap gap-2 *:flex-1">
            {!deleted && c.has_access && (
              <Link to={`/learn/${c.course_id}`} className="btn-main">
                <Icon name="play" className="size-4" /> {c.percent === 0 ? 'Start' : c.percent === 100 ? 'Review' : 'Continue'}
              </Link>
            )}
            {pendingCourse && <StudentPayButton enrollmentId={c.id} amount={c.plan_price} currency={c.currency} />}
            <Link to={`/my-scorecards/${c.id}`} className="btn-plain">
              Score card
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
