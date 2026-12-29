import { isStudent, isTrainer, useCan, useMe } from '../lib/session'
import type { Me } from '../lib/types'
import type { IconName } from './icons'

export type Item = { label: string; to: string; icon: IconName; permission?: string; end?: boolean; also?: string }
export type Group = { label: string; items: Item[] }

const STAFF: Group[] = [
  {
    label: '',
    items: [
      { label: 'Dashboard', to: '/', icon: 'home', end: true },
      { label: 'Courses', to: '/courses', icon: 'book', permission: 'course.view' },
      { label: 'Books', to: '/books', icon: 'layers', permission: 'material.upload' },
      { label: 'Score cards', to: '/scorecards', icon: 'award', permission: 'scorecard.view' },
    ],
  },
  {
    label: 'People',
    items: [
      { label: 'Students', to: '/students', icon: 'users', permission: 'student.view' },
      { label: 'Trainers', to: '/trainers', icon: 'teacher', permission: 'trainer.view' },
      { label: 'Staff', to: '/staff', icon: 'badge', permission: 'staff.view' },
      { label: 'Roles', to: '/roles', icon: 'shield', permission: 'role.view' },
    ],
  },
  { label: 'Reports', items: [{ label: 'Attendance', to: '/attendance', icon: 'clock', permission: 'live.attendance_view' }] },
  {
    label: 'Fees',
    items: [
      { label: 'Enrolments', to: '/enrollments', icon: 'enrol', permission: 'enrollment.view' },
      { label: 'Payments', to: '/payments', icon: 'wallet', permission: 'payment.view' },
    ],
  },
  {
    label: 'Academy',
    items: [
      { label: 'Academy settings', to: '/settings', icon: 'settings', permission: 'academy.view' },
      { label: 'Certificate design', to: '/certificate-design', icon: 'pencil', permission: 'certificate_template.manage' },
      { label: 'Plan and billing', to: '/billing', icon: 'card', permission: 'academy.billing_view' },
    ],
  },
]

const ME: Item = { label: 'Profile', to: '/profile', icon: 'user' }

const STUDENT: Group[] = [
  {
    label: '',
    items: [
      { label: 'My courses', to: '/?all', icon: 'book', end: true, also: '/(learn|my-scorecards)/' },
      { label: 'My payments', to: '/my-payments', icon: 'wallet' },
      ME,
    ],
  },
]

/** Students and trainers have few places to go, so their menu is along the top. */
export const hasTopMenu = (me: Me): boolean => isStudent(me) || isTrainer(me)

/** What this person may open. */
export function useNav(): Group[] {
  const can = useCan()
  if (isStudent(useMe())) return STUDENT
  return STAFF.map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || can(i.permission)) })).filter((g) => g.items.length)
}

export function isHere(item: Item, pathname: string): boolean {
  const to = item.to.split('?')[0]
  return pathname === to || (!item.end && pathname.startsWith(`${to}/`)) || (!!item.also && new RegExp(`^${item.also}`).test(pathname))
}

/** Up to four, for the bar along the bottom of a phone. */
export function useBottom(groups: Group[]): Item[] {
  const top = hasTopMenu(useMe())
  const all = groups.flatMap((g) => g.items)
  const first = ['/', '/courses', '/students', '/enrollments'].flatMap((to) => all.filter((i) => i.to === to))
  return (top ? all : first.length > 1 ? first : all).slice(0, 4)
}

export type Shortcut = { label: string; to: string; icon: IconName }

/** Things people do often. */
export function useShortcuts(): Shortcut[] {
  const can = useCan()
  const all: (Shortcut | false)[] = [
    can('student.create') && { label: 'Add student', to: '/students?new', icon: 'users' },
    can('enrollment.create') && can('student.view') && can('course.view') && { label: 'Enrol a student', to: '/enrollments?new', icon: 'enrol' },
    can('course.create') && { label: 'Add course', to: '/courses?new', icon: 'book' },
    can('trainer.create') && { label: 'Add trainer', to: '/trainers?new', icon: 'teacher' },
  ]
  return all.filter((s) => s !== false)
}
