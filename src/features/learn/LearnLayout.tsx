import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation, useOutletContext, useParams } from 'react-router'
import { Cover } from '../../components/Brand'
import { SearchChoices } from '../../components/Choose'
import { Icon } from '../../components/icons'
import { Menu } from '../../components/Menu'
import { Failed, Loading } from '../../components/ui'
import { useArrival } from '../../lib/motion'
import { useApi } from '../../lib/query'
import type { LearnCourse, MyCourse } from '../../lib/types'

const TABS: [part: string, label: string][] = [
  ['', 'Lessons'],
  ['live', 'Live classes'],
  ['assignments', 'Assignments'],
  ['exams', 'Exams'],
  ['progress', 'Progress'],
  ['files', 'Files'],
  ['scorecard', 'Score card'],
]

const myCourse = (e: MyCourse) => ({ value: e.course_id!, label: e.course, note: `${e.percent}% complete`, to: `/learn/${e.course_id}` })

/** Everything inside one course: its name and tabs, and the course itself for each page. */
export default function LearnLayout() {
  const { id = '' } = useParams()
  const { pathname } = useLocation()
  const course = useApi<LearnCourse>(`/learn/courses/${id}/`)
  const c = course.data
  const page = useArrival<HTMLDivElement>(pathname)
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
      {part !== 'topics' && <CourseHead id={id} title={c.title} image={c.image} here={here} />}
      <div ref={page} className={here === '' ? undefined : 'mt-8'}>
        <Outlet context={c} />
      </div>
    </>
  )
}

function CourseHead({ id, title, image, here }: { id: string; title: string; image: string; here: string }) {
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
        <div className="flex min-w-0 items-center gap-4">
          {image && (
            <span className="w-20 shrink-0 sm:w-28">
              <Cover title={title} image={image} className="rounded-lg" />
            </span>
          )}
          <Title className="min-w-0 font-display text-2xl leading-tight font-semibold tracking-tight break-words sm:text-3xl">{title}</Title>
        </div>
        <Menu label="Change course" className="min-h-11 font-medium text-link">
          {/* Deleted courses have no page to open, and archived ones are reached from My courses. */}
          <SearchChoices label="My courses" source="/learn/courses/?usable" option={myCourse} value={id} />
          <Link to="/?all" className="mt-1 flex items-center justify-between border-t border-line px-3 py-2 font-medium text-link hover:bg-canvas">
            All my courses <Icon name="next" className="size-4" />
          </Link>
        </Menu>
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
