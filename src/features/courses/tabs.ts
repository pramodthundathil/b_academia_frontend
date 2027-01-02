import type { IconName } from '../../components/icons'

export type Tab = { key: string; label: string; permission?: string }
type Group = { label: string; icon: IconName; tabs: Tab[] }

/** The menu of a course. A group with several tabs shows them as a second row on the page. */
const GROUPS: Group[] = [
  { label: 'Course content', icon: 'layers', tabs: [{ key: 'curriculum', label: 'Course content' }] },
  { label: 'Files', icon: 'folder', tabs: [{ key: 'materials', label: 'Files' }] },
  { label: 'Live classes', icon: 'video', tabs: [{ key: 'live', label: 'Live classes', permission: 'live.view' }] },
  { label: 'Assignments', icon: 'pencil', tabs: [{ key: 'assignments', label: 'Assignments', permission: 'assignment.view' }] },
  { label: 'Exams', icon: 'exam', tabs: [{ key: 'exams', label: 'Exams', permission: 'exam.view' }] },
  {
    label: 'Students',
    icon: 'users',
    tabs: [
      { key: 'students', label: 'Progress', permission: 'progress.view_students' },
      { key: 'attendance', label: 'Attendance', permission: 'live.attendance_view' },
      { key: 'scorecards', label: 'Score cards', permission: 'scorecard.view' },
      { key: 'enrolments', label: 'Enrolments', permission: 'enrollment.view' },
    ],
  },
  {
    label: 'Setup',
    icon: 'settings',
    tabs: [
      { key: 'plans', label: 'Fee plans' },
      { key: 'trainers', label: 'Trainers' },
      { key: 'about', label: 'About' },
    ],
  },
]

/** Only what this person may open. */
export const groupsFor = (can: (permission: string) => boolean) =>
  GROUPS.map((g) => ({ ...g, tabs: g.tabs.filter((t) => !t.permission || can(t.permission)) })).filter((g) => g.tabs.length > 0)
