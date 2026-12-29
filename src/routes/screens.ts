import { prefetch } from '../lib/query'

/** The screens in the menu. Each is its own download. */
export const screens = {
  dashboard: () => import('../features/dashboard/DashboardPage'),
  teach: () => import('../features/dashboard/TeachPage'),
  myCourses: () => import('../features/learn/MyCoursesPage'),
  courses: () => import('../features/courses/CoursesPage'),
  books: () => import('../features/books/BooksPage'),
  scorecards: () => import('../features/scorecards/ScoreCardsPage'),
  attendance: () => import('../features/courses/AttendancePage'),
  people: () => import('../features/people/PeoplePage'),
  roles: () => import('../features/people/RolesPage'),
  enrollments: () => import('../features/enrollments/EnrollmentsPage'),
  payments: () => import('../features/enrollments/PaymentsPage'),
  settings: () => import('../features/settings/SettingsPage'),
  design: () => import('../features/certificates/DesignPage'),
  billing: () => import('../features/billing/BillingPage'),
  myPayments: () => import('../features/learn/MyPaymentsPage'),
  profile: () => import('../features/settings/ProfilePage'),
}

const READY: Record<string, { screen: () => Promise<unknown>; path?: string }> = {
  '/courses': { screen: screens.courses, path: '/courses/' },
  '/books': { screen: screens.books, path: '/materials/?view=pdf' },
  '/scorecards': { screen: screens.scorecards, path: '/scorecards/' },
  '/attendance': { screen: screens.attendance, path: '/live-classes/?status=ended&ordering=-scheduled' },
  '/students': { screen: screens.people, path: '/students/' },
  '/trainers': { screen: screens.people, path: '/trainers/' },
  '/staff': { screen: screens.people, path: '/staff/' },
  '/roles': { screen: screens.roles, path: '/roles/' },
  '/enrollments': { screen: screens.enrollments, path: '/enrollments/' },
  '/payments': { screen: screens.payments, path: '/payments/' },
  '/settings': { screen: screens.settings },
  '/certificate-design': { screen: screens.design },
  '/billing': { screen: screens.billing },
  '/my-payments': { screen: screens.myPayments, path: '/learn/payments/' },
  '/profile': { screen: screens.profile },
}

/** Someone is pointing at a menu item: get its screen and its list, so it opens at once. */
export function warm(to: string) {
  const ready = READY[to]
  if (!ready) return
  ready.screen().catch(() => {}) // opening it tries again
  if (ready.path) prefetch(ready.path)
}
