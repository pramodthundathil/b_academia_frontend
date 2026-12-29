import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation, useOutletContext, useParams } from 'react-router'
import { Icon } from '../../components/icons'
import { Menu } from '../../components/Menu'
import { Failed, Loading } from '../../components/ui'
import { useApi } from '../../lib/query'
import type { LearnCourse, MyCourse, Page } from '../../lib/types'

const TABS: [part: string, label: string][] = [
  ['', 'Lessons'],
  ['live', 'Live classes'],
  ['assignments', 'Assignments'],
  ['exams', 'Exams'],
  ['progress', 'Progress'],
  ['files', 'Files'],
  ['scorecard', 'Score card'],
]

/** Everything inside one course: its name and tabs, and the course itself for each page. */
export default function LearnLayout() {
  const { id = '' } = useParams()
  const { pathname } = useLocation()
  const course = useApi<LearnCourse>(`/learn/courses/${id}/`)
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
  const part = pathname.slice(`/learn/${id}/`.length).split('/')[0]
  const here = part === 'attempts' ? 'exams' : TABS.some(([key]) => key === part) ? part : ''
  return (
    <>
      {/* A lesson has the screen to itself. */}
      {part !== 'topics' && <CourseHead id={id} title={c.title} here={here} />}
      {here === '' ? <Outlet context={c} /> : <div className="mt-8"><Outlet context={c} /></div>}
    </>
  )
}

function CourseHead({ id, title, here }: { id: string; title: string; here: string }) {
  const { data: mine } = useApi<Page<MyCourse>>('/learn/courses/?page_size=100')
  // Deleted courses have no page to open, and archived ones are reached from My courses.
  const others = mine?.results.filter((e) => e.has_access && e.course_status === 'published' && e.course_id !== id) ?? []
  const strip = useRef<HTMLElement>(null)
  // On a phone the row is wider than the screen: bring the current one into view.
  useEffect(() => {
    const tab = strip.current?.querySelector<HTMLElement>('[aria-current=page]')
    if (tab) strip.current!.scrollLeft = tab.offsetLeft - strip.current!.offsetLeft - 24
  }, [here])
  // The other tabs have a heading of their own.
  const Title = here === '' ? 'h1' : 'p'
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <Title className="min-w-0 font-display text-2xl leading-tight font-semibold tracking-tight break-words sm:text-3xl">{title}</Title>
        {others.length > 0 && (
          <Menu label="Change course" className="min-h-11 font-medium text-link">
            {others.map((e) => (
              <Link key={e.id} to={`/learn/${e.course_id}`} className="block rounded-lg px-3 py-2 break-words hover:bg-canvas">
                {e.course}
                <span className="block text-xs text-ink-2">{e.percent}% complete</span>
              </Link>
            ))}
            <Link to="/?all" className="mt-1 flex items-center justify-between border-t border-line px-3 py-2 font-medium text-link hover:bg-canvas">
              All my courses <Icon name="next" className="size-4" />
            </Link>
          </Menu>
        )}
      </div>
      <nav ref={strip} aria-label="Course" className="mt-4 flex gap-7 overflow-x-auto border-b border-line text-base [scrollbar-width:none]">
        {TABS.map(([part, label]) => (
          <Link key={part} to={part ? `/learn/${id}/${part}` : `/learn/${id}`} aria-current={here === part ? 'page' : undefined} className="shrink-0 border-b-3 border-transparent py-2.5 font-medium text-ink-2 hover:text-ink aria-[current]:border-link aria-[current]:font-semibold aria-[current]:text-ink">
            {label}
          </Link>
        ))}
      </nav>
    </>
  )
}

export const useCourse = () => useOutletContext<LearnCourse>()
