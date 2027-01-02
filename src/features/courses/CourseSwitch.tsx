import { Link } from 'react-router'
import { SearchChoices } from '../../components/Choose'
import { Icon } from '../../components/icons'
import { Menu } from '../../components/Menu'
import { courseChoice } from '../../lib/choices'
import type { Course } from '../../lib/types'

/** Beside the name of a course: goes to another one, on the same tab. */
export function CourseSwitch({ id, tab }: { id: string; tab: string }) {
  return (
    <Menu label="Change course" className="min-h-10 rounded-xl bg-lilac px-3 text-sm font-medium text-link hover:brightness-95">
      <SearchChoices label="Courses" source="/courses/?ordering=title" option={(o: Course) => ({ ...courseChoice(o), to: `/courses/${o.id}?tab=${tab}` })} value={id} />
      <Link to="/courses" className="mt-1 flex items-center justify-between border-t border-line px-3 py-2 font-medium text-link hover:bg-canvas">
        All courses <Icon name="next" className="size-4" />
      </Link>
    </Menu>
  )
}
