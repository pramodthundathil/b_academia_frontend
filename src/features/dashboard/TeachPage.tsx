import { Link } from 'react-router'
import { Cover } from '../../components/Brand'
import { DataList } from '../../components/DataList'
import type { IconName } from '../../components/icons'
import { Icon } from '../../components/icons'
import { Badge, PageHead } from '../../components/ui'
import { useCan, useMe } from '../../lib/session'
import type { Course } from '../../lib/types'
import { Waiting } from './Waiting'

/** A trainer's first screen: what is waiting for them, and the courses they teach. */
export default function TeachPage() {
  const me = useMe()
  return (
    <>
      <PageHead title={`Hello, ${me.user.full_name.split(' ')[0]}`} note="What is waiting for you, and the courses you teach." />
      <Waiting />
      <h2 className="mb-3 text-lg">Your courses</h2>
      <DataList<Course> url="/courses/" card={(c) => <CourseCard course={c} />} empty="You are not teaching a course yet. Your academy will assign you." />
    </>
  )
}

function CourseCard({ course: c }: { course: Course }) {
  const can = useCan()
  const to = `/courses/${c.id}`
  const links: ([string, string, IconName] | false)[] = [
    ['Curriculum', to, 'layers'],
    can('live.view') && ['Live classes', `${to}?tab=live`, 'video'],
    can('progress.view_students') && ['Students', `${to}?tab=students`, 'users'],
    can('assignment.view') && ['Assignments', `${to}?tab=assignments`, 'pencil'],
    can('exam.view') && ['Exams', `${to}?tab=exams`, 'exam'],
  ]
  return (
    <article className="card flex flex-col overflow-hidden p-0">
      <Cover title={c.title} image={c.image} />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-base break-words">
            <Link to={to} className="hover:text-link">
              {c.title}
            </Link>
          </h3>
          <Badge value={c.status} />
        </div>
        <p className="mt-1 text-ink-2">
          {c.students} active {c.students === 1 ? 'student' : 'students'}
        </p>
        <nav aria-label={c.title} className="mt-auto grid grid-cols-2 gap-2 pt-5">
          {links.map(
            (l) =>
              l && (
                <Link key={l[0]} to={l[1]} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 font-medium hover:border-violet/50 hover:bg-canvas">
                  <Icon name={l[2]} className="size-[18px] text-link" /> {l[0]}
                </Link>
              ),
          )}
        </nav>
      </div>
    </article>
  )
}
