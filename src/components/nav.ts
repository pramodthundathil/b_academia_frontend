import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { isStudent, isTrainer, useCan, useMe } from '../lib/session'
import type { Me } from '../lib/types'
import type { IconName } from './icons'

export type Item = { label: string; to: string; icon: IconName; /** Any one of several, with | between them. */ permission?: string; end?: boolean; also?: string }
/** A group with an icon opens and closes in the side menu. */
export type Group = { label: string; icon?: IconName; items: Item[] }

const STAFF: Group[] = [
  {
    label: '',
    items: [{ label: 'Dashboard', to: '/', icon: 'home', end: true }],
  },
  {
    label: 'Academics',
    icon: 'layers',
    items: [
      { label: 'Courses', to: '/courses', icon: 'book', permission: 'course.view' },
      { label: 'Live classes', to: '/live-classes', icon: 'video', permission: 'live.view' },
      { label: 'Assignments', to: '/assignments', icon: 'pencil', permission: 'assignment.view' },
      { label: 'Exams', to: '/exams', icon: 'exam', permission: 'exam.view' },
      { label: 'Books', to: '/books', icon: 'bookmark', permission: 'material.upload' },
      { label: 'Score cards', to: '/scorecards', icon: 'award', permission: 'scorecard.view' },
    ],
  },
  {
    label: 'People',
    items: [
      { label: 'Students', to: '/students', icon: 'users', permission: 'student.view' },
      { label: 'Trainers', to: '/trainers', icon: 'teacher', permission: 'trainer.view' },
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
      { label: 'Score card design', to: '/scorecard-design', icon: 'award', permission: 'certificate_template.manage' },
      { label: 'Plan and billing', to: '/billing', icon: 'card', permission: 'academy.billing_view' },
    ],
  },
]

const CRM: Group[] = [
  {
    label: '',
    items: [
      { label: 'Dashboard', to: '/crm', icon: 'home', end: true },
      { label: 'Leads', to: '/crm/leads', icon: 'users', permission: 'lead.view' },
      { label: 'Follow-ups', to: '/crm/follow-ups', icon: 'calendar', permission: 'lead.view' },
      { label: 'Calls', to: '/crm/calls', icon: 'phone', permission: 'lead.view' },
      { label: 'WhatsApp', to: '/crm/whatsapp', icon: 'chat', permission: 'lead.view' },
      { label: 'Performance', to: '/crm/performance', icon: 'chart', permission: 'lead.view' },
    ],
  },
  {
    label: 'Set up',
    items: [
      { label: 'Stages', to: '/crm/stages', icon: 'layers', permission: 'crm.manage' },
      { label: 'Integrations', to: '/crm/integrations', icon: 'link', permission: 'crm.manage' },
    ],
  },
]

const HR: Group[] = [
  {
    label: '',
    items: [
      { label: 'Dashboard', to: '/hr', icon: 'home', end: true },
      { label: 'Employees', to: '/hr/employees', icon: 'badge', permission: 'staff.view' },
      { label: 'Approvals', to: '/hr/approvals', icon: 'check' },
      { label: 'Requests', to: '/hr/requests', icon: 'inbox', permission: 'hr_request.view' },
    ],
  },
  {
    label: 'People',
    icon: 'users',
    items: [
      { label: 'Recruitment', to: '/hr/recruitment', icon: 'enrol', permission: 'recruitment.manage' },
      { label: 'To do', to: '/hr/tasks', icon: 'check', permission: 'staff.view' },
      { label: 'Leaving', to: '/hr/leaving', icon: 'out', permission: 'payroll.pay' },
      { label: 'Documents', to: '/hr/documents', icon: 'folder', permission: 'employee.view_private' },
      { label: 'Letters', to: '/hr/letters', icon: 'file', permission: 'letter.manage' },
      { label: 'Assets', to: '/hr/assets', icon: 'bookmark', permission: 'asset.manage' },
    ],
  },
  {
    label: 'Time',
    items: [
      { label: 'Leave', to: '/hr/leave', icon: 'calendar', permission: 'staff_leave.view' },
      { label: 'Attendance', to: '/hr/attendance', icon: 'clock', permission: 'staff_attendance.manage' },
    ],
  },
  {
    label: 'Pay',
    icon: 'wallet',
    items: [
      { label: 'Payroll', to: '/hr/payroll', icon: 'wallet', permission: 'payroll.view' },
      { label: 'Loans and extra pay', to: '/hr/loans', icon: 'card', permission: 'loan.view' },
      { label: 'Expense claims', to: '/hr/expenses', icon: 'card', permission: 'expense.view' },
      { label: 'PF and ESI', to: '/hr/pf-esi', icon: 'shield', permission: 'payroll.view' },
      { label: 'Gratuity', to: '/hr/gratuity', icon: 'award', permission: 'salary.view' },
    ],
  },
  {
    label: 'Growth',
    icon: 'award',
    items: [
      { label: 'Performance', to: '/hr/performance', icon: 'chart', permission: 'performance.manage' },
      { label: 'Training', to: '/hr/training', icon: 'teacher', permission: 'training.manage' },
      { label: 'Notices', to: '/hr/notices', icon: 'bell', permission: 'hr_notice.manage' },
      { label: 'Complaints and ideas', to: '/hr/feedback', icon: 'chat', permission: 'feedback.view' },
    ],
  },
  {
    label: 'Set up',
    items: [
      { label: 'Reports', to: '/hr/reports', icon: 'chart', permission: 'staff.view' },
      { label: 'Roles', to: '/hr/roles', icon: 'lock', permission: 'role.view' },
      { label: 'HR settings', to: '/hr/settings', icon: 'settings', permission: 'hr.manage' },
    ],
  },
]

const ACCOUNTS: Group[] = [
  {
    label: '',
    items: [
      { label: 'Dashboard', to: '/accounts', icon: 'home', end: true },
      { label: 'Approvals', to: '/accounts/approvals', icon: 'check' },
      { label: 'Bank and cash', to: '/accounts/bank', icon: 'card', permission: 'books.view|bank.match' },
      { label: 'GST', to: '/accounts/gst', icon: 'shield', permission: 'books.view|gst.manage' },
    ],
  },
  {
    label: 'Money out',
    items: [
      { label: 'Payments to make', to: '/accounts/payments', icon: 'wallet', permission: 'payout.view' },
      { label: 'Payments made', to: '/accounts/paid', icon: 'check', permission: 'books.view' },
      { label: 'Bills', to: '/accounts/bills', icon: 'file', permission: 'books.view|bill.manage' },
      { label: 'Vendors', to: '/accounts/vendors', icon: 'users', permission: 'books.view|bill.manage' },
    ],
  },
  {
    label: 'Money in',
    items: [
      { label: 'Payments received', to: '/accounts/received', icon: 'down', permission: 'books.view|receipt.manage|invoice.manage' },
      { label: 'Invoices', to: '/accounts/invoices', icon: 'file', permission: 'books.view|invoice.manage' },
      { label: 'Customers', to: '/accounts/customers', icon: 'user', permission: 'books.view|invoice.manage' },
    ],
  },
  {
    label: 'Books',
    items: [
      { label: 'Journal', to: '/accounts/journal', icon: 'book', permission: 'books.view', also: '/accounts/entries/' },
      { label: 'Vouchers', to: '/accounts/vouchers', icon: 'pencil', permission: 'books.view|voucher.create' },
      { label: 'Day book', to: '/accounts/day-book', icon: 'calendar', permission: 'books.view' },
      { label: 'Chart of accounts', to: '/accounts/ledgers', icon: 'layers', permission: 'books.view|books.manage' },
      { label: 'Reports', to: '/accounts/reports', icon: 'chart', permission: 'books.view' },
    ],
  },
  {
    label: 'Set up',
    items: [
      { label: 'Audit trail', to: '/accounts/audit', icon: 'shield', permission: 'books.audit' },
      { label: 'Accounts settings', to: '/accounts/settings', icon: 'settings', permission: 'books.view|books.manage|books.close' },
    ],
  },
]

const MY_HR: Group[] = [
  {
    label: '',
    items: [
      { label: 'Overview', to: '/my-hr', icon: 'home', end: true },
      { label: 'Approvals', to: '/my-hr/approvals', icon: 'check' },
      { label: 'My leave', to: '/my-hr/leave', icon: 'calendar' },
      { label: 'My requests', to: '/my-hr/requests', icon: 'inbox' },
      { label: 'My attendance', to: '/my-hr/attendance', icon: 'clock' },
    ],
  },
  {
    label: 'Pay',
    items: [
      { label: 'My pay', to: '/my-hr/payslips', icon: 'wallet' },
      { label: 'My expenses', to: '/my-hr/expenses', icon: 'card' },
      { label: 'My loans', to: '/my-hr/loans', icon: 'card' },
    ],
  },
  {
    label: 'Work',
    icon: 'award',
    items: [
      { label: 'Reviews', to: '/my-hr/reviews', icon: 'award' },
      { label: 'Goals', to: '/my-hr/goals', icon: 'chart' },
      { label: 'Training', to: '/my-hr/trainings', icon: 'teacher' },
      { label: 'Interviews', to: '/my-hr/interviews', icon: 'chat' },
    ],
  },
  {
    label: 'More',
    items: [
      { label: 'Notices', to: '/my-hr/notices', icon: 'bell' },
      { label: 'My documents', to: '/my-hr/documents', icon: 'folder', also: '/my-hr/letters/' },
      { label: 'Things I have', to: '/my-hr/assets', icon: 'bookmark' },
      { label: 'Complaints and ideas', to: '/my-hr/feedback', icon: 'chat' },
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

const allowed = (groups: Group[], can: (permission: string) => boolean): Group[] =>
  groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || i.permission.split('|').some(can)) })).filter((g) => g.items.length)

/** A part of the product with its own dashboard and menu. A new one needs a line in `PANELS`. */
export type Panel = { id: string; label: string; note: string; icon: IconName; home: string; groups: Group[]; /** Any one of these opens it. */ permissions?: string[]; /** Only for people with an HR record. */ forEmployees?: boolean }

/** The same as PANEL in api/views/hr.py, and who may change roles. */
export const HR_PERMISSIONS = ['staff.view', 'employee.view_private', 'salary.view', 'payroll.view', 'staff_leave.view', 'staff_attendance.manage', 'expense.view', 'hr.manage', 'approval.override', 'hr_request.view', 'loan.view', 'letter.manage', 'recruitment.manage', 'performance.manage', 'training.manage', 'asset.manage', 'hr_notice.manage', 'feedback.view']

/** The same as PANEL in api/views/accounts.py. */
export const ACCOUNTS_PERMISSIONS = ['books.view', 'books.manage', 'books.close', 'books.export', 'books.audit', 'voucher.create', 'voucher.approve', 'payout.view', 'payout.approve', 'payout.pay', 'bill.manage', 'invoice.manage', 'receipt.manage', 'gst.manage', 'bank.match']

const PANELS: Panel[] = [
  { id: 'academy', label: 'Academy', note: 'Courses, students and fees', icon: 'book', home: '/', groups: STAFF },
  { id: 'crm', label: 'CRM', note: 'Leads, calls and follow-ups', icon: 'phone', home: '/crm', groups: CRM, permissions: ['lead.view'] },
  { id: 'hr', label: 'HR', note: 'Staff, leave and payroll', icon: 'badge', home: '/hr', groups: HR, permissions: HR_PERMISSIONS },
  { id: 'accounts', label: 'Accounts', note: 'Payments, bills, invoices and books', icon: 'chart', home: '/accounts', groups: ACCOUNTS, permissions: ACCOUNTS_PERMISSIONS },
  // Last, so that nobody with other work starts here.
  { id: 'my-hr', label: 'My HR', note: 'My leave, pay and requests', icon: 'user', home: '/my-hr', groups: MY_HR, forEmployees: true },
]

/** The panels this person may open. Someone who only works with leads or HR has no use for an empty academy panel. */
export function usePanels(): Panel[] {
  const me = useMe()
  const can = useCan()
  if (isStudent(me)) return [{ ...PANELS[0], groups: STUDENT }]
  const open = PANELS.filter((p) => (p.forEmployees ? me.is_employee : !p.permissions || p.permissions.some(can))).map((p) => ({ ...p, groups: allowed(p.groups, can) }))
  const useful = open.filter((p) => p.groups.flatMap((g) => g.items).length > 1)
  return useful.length ? useful : open.slice(0, 1)
}

let last = ''

/** The panel on screen. A page that belongs to no panel, such as the profile, stays in the last one. */
export function usePanel(): Panel {
  const { pathname } = useLocation()
  const panels = usePanels()
  const shared = pathname === '/profile'
  const id = shared ? last : (PANELS.find((p) => p.home !== '/' && (pathname === p.home || pathname.startsWith(`${p.home}/`)))?.id ?? 'academy')
  useEffect(() => {
    if (!shared) last = id
  }, [shared, id])
  return panels.find((p) => p.id === id) ?? panels[0]
}

/** Students and trainers have few places to go in the academy panel, so their menu is along the top. */
export const hasTopMenu = (me: Me, panel: Panel): boolean => panel.id === 'academy' && (isStudent(me) || isTrainer(me))

export function isHere(item: Item, pathname: string): boolean {
  const to = item.to.split('?')[0]
  return pathname === to || (!item.end && pathname.startsWith(`${to}/`)) || (!!item.also && new RegExp(`^${item.also}`).test(pathname))
}

/** Up to four, for the bar along the bottom of a phone. */
export function useBottom(panel: Panel): Item[] {
  const top = hasTopMenu(useMe(), panel)
  const all = panel.groups.flatMap((g) => g.items)
  if (panel.id !== 'academy') return all.slice(0, 4)
  const first = ['/', '/courses', '/students', '/enrollments'].flatMap((to) => all.filter((i) => i.to === to))
  return (top ? all : first.length > 1 ? first : all).slice(0, 4)
}

export type Shortcut = { label: string; to: string; icon: IconName }

/** Things people do often. */
export function useShortcuts(panel: Panel): Shortcut[] {
  const can = useCan()
  if (panel.id === 'crm') return can('lead.create') ? [{ label: 'Add lead', to: '/crm/leads?new', icon: 'users' }] : []
  if (panel.id === 'hr') {
    const hr: (Shortcut | false)[] = [
      can('staff.create') && { label: 'Add employee', to: '/hr/employees?new', icon: 'badge' },
      can('staff_leave.decide') && { label: 'Enter leave', to: '/hr/leave?new', icon: 'calendar' },
      can('payroll.run') && { label: 'Start payroll', to: '/hr/payroll?new', icon: 'wallet' },
    ]
    return hr.filter((s) => s !== false)
  }
  if (panel.id === 'accounts') return can('voucher.create') ? [{ label: 'New voucher', to: '/accounts/vouchers/new', icon: 'pencil' }] : []
  if (panel.id === 'my-hr')
    return [
      { label: 'Ask for leave', to: '/my-hr/leave?new', icon: 'calendar' },
      { label: 'Claim an expense', to: '/my-hr/expenses?new', icon: 'card' },
      { label: 'Ask for something else', to: '/my-hr/requests?new', icon: 'inbox' },
    ]
  const all: (Shortcut | false)[] = [
    can('student.create') && { label: 'Add student', to: '/students?new', icon: 'users' },
    can('enrollment.create') && can('student.view') && can('course.view') && { label: 'Enrol a student', to: '/enrollments?new', icon: 'enrol' },
    can('course.create') && { label: 'Add course', to: '/courses?new', icon: 'book' },
    can('trainer.create') && { label: 'Add trainer', to: '/trainers?new', icon: 'teacher' },
  ]
  return all.filter((s) => s !== false)
}
