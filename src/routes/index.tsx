import type { ComponentType } from 'react'
import { lazy } from 'react'
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router'
import { Mark } from '../components/Brand'
import { Shell } from '../components/Shell'
import { Failed } from '../components/ui'
import { AuthLayout } from '../features/auth/AuthLayout'
import { LoginPage } from '../features/auth/LoginPage'
import { Crash } from './Crash'
import { screens } from './screens'
import { isStudent, isTrainer, useCan, useMe, useSession } from '../lib/session'

function Starting() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-screen items-center justify-center">
      <Mark className="size-14 animate-pulse" />
    </div>
  )
}

function Private() {
  const session = useSession()
  const here = useLocation()
  if (session.data) return <Shell />
  if (session.error) return <div className="p-6"><Failed error={session.error} retry={session.refetch} /></div>
  if (session.isPending) return <Starting />
  return <Navigate to="/login" replace state={{ from: here.pathname + here.search }} />
}

function Public() {
  const session = useSession()
  const state = useLocation().state as { from?: string } | null
  if (session.data) return <Navigate to={state?.from ?? '/'} replace />
  if (session.isPending) return <p role="status" className="text-ink-2">Loading…</p>
  return <Outlet />
}

/** Each screen is downloaded only when it is first opened. */
function page(load: () => Promise<{ default: ComponentType }>, permission?: string) {
  const Screen = lazy(load)
  function Guarded() {
    const can = useCan()
    if (permission && !can(permission)) return <p className="card py-10 text-center">You do not have permission to see this.</p>
    return <Screen />
  }
  return <Guarded />
}

const staffHome = page(screens.dashboard)
const studentHome = page(screens.myCourses)
const trainerHome = page(screens.teach)
function Home() {
  const me = useMe()
  return isStudent(me) ? studentHome : isTrainer(me) ? trainerHome : staffHome
}

const { people } = screens
const person = () => import('../features/people/PersonPage')

export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    errorElement: <Crash />,
    children: [
      { element: <Public />, children: [{ path: 'login', element: <LoginPage /> }] },
      { path: 'forgot', lazy: async () => ({ Component: (await import('../features/auth/ForgotPage')).default }) },
      { path: 'account/reset/:uid/:token', lazy: async () => ({ Component: (await import('../features/auth/ResetPage')).default }) },
      { path: 'invite/:token', lazy: async () => ({ Component: (await import('../features/auth/InvitePage')).default }) },
    ],
  },
  // Opened inside the mobile app, which signs it in. See features/live/AppLiveClassPage.
  { path: 'app/live/:liveClassId', errorElement: <Crash />, lazy: async () => ({ Component: (await import('../features/live/AppLiveClassPage')).default }) },
  { path: 'app/books/:materialId', errorElement: <Crash />, lazy: async () => ({ Component: (await import('../features/books/AppBookPage')).default }) },
  {
    element: <Private />,
    errorElement: <Crash />,
    children: [
      { index: true, element: <Home /> },
      {
        path: 'learn/:id',
        element: page(() => import('../features/learn/LearnLayout')),
        children: [
          { index: true, element: page(() => import('../features/learn/LearnCoursePage')) },
          { path: 'subjects/:subjectId', element: page(() => import('../features/learn/LearnCoursePage')) },
          { path: 'topics/:topicId', element: page(() => import('../features/learn/TopicPage')) },
          { path: 'live', element: page(() => import('../features/learn/LearnLiveClassesPage')) },
          { path: 'live/:liveClassId', element: page(() => import('../features/learn/LearnLiveRoomPage')) },
          { path: 'assignments', element: page(() => import('../features/learn/AssignmentsPage')) },
          { path: 'assignments/:assignmentId', element: page(() => import('../features/learn/AssignmentPage')) },
          { path: 'exams', element: page(() => import('../features/learn/ExamsPage')) },
          { path: 'exams/:examId', element: page(() => import('../features/learn/ExamPage')) },
          { path: 'attempts/:attemptId', element: page(() => import('../features/learn/AttemptPage')) },
          { path: 'files', element: page(() => import('../features/learn/CourseFilesPage')) },
          { path: 'scorecard', element: page(() => import('../features/scorecards/MyScoreCardPage')) },
          { path: 'progress', element: page(() => import('../features/learn/MyProgressPage')) },
        ],
      },
      { path: 'my-scorecards/:enrollmentId', element: page(() => import('../features/scorecards/MyScoreCardPage')) },
      { path: 'scorecards', element: page(screens.scorecards, 'scorecard.view') },
      { path: 'attendance', element: page(screens.attendance, 'live.attendance_view') },
      { path: 'scorecards/:id', element: page(() => import('../features/scorecards/ScoreCardPage'), 'scorecard.view') },
      {
        path: 'courses/:id',
        element: page(() => import('../features/courses/CourseLayout')),
        children: [
          { path: 'students/:enrollmentId', element: page(() => import('../features/courses/StudentProgressPage'), 'progress.view_students') },
          { index: true, element: page(() => import('../features/courses/CoursePage'), 'course.view') },
          { path: 'live/:liveClassId', element: page(() => import('../features/courses/CourseLiveRoomPage'), 'live.view') },
          { path: 'assignments/:assignmentId', element: page(() => import('../features/work/AssignmentPage'), 'assignment.view') },
          { path: 'submissions/:submissionId', element: page(() => import('../features/work/SubmissionPage'), 'assignment.view') },
          { path: 'exams/:examId', element: page(() => import('../features/work/ExamPage'), 'exam.view') },
          { path: 'attempts/:attemptId', element: page(() => import('../features/work/AttemptPage'), 'exam.results_view') },
        ],
      },
      ...['student', 'trainer', 'staff'].flatMap((kind) => {
        const path = kind === 'staff' ? 'staff' : `${kind}s`
        return [
          { path, element: page(async () => ({ default: (await people())[kind as 'student' | 'trainer' | 'staff'] }), `${kind}.view`) },
          { path: `${path}/:id`, element: page(async () => ({ default: (await person())[kind as 'student' | 'trainer' | 'staff'] }), `${kind}.view`) },
        ]
      }),
      { path: 'my-payments', element: page(screens.myPayments) },
      { path: 'roles', element: page(screens.roles, 'role.view') },
      { path: 'courses', element: page(screens.courses, 'course.view') },
      { path: 'books', element: page(screens.books, 'material.upload') },
      { path: 'enrollments', element: page(screens.enrollments, 'enrollment.view') },
      { path: 'enrollments/:id', element: page(() => import('../features/enrollments/EnrollmentPage'), 'enrollment.view') },
      { path: 'payments', element: page(screens.payments, 'payment.view') },
      { path: 'billing', element: page(screens.billing, 'academy.billing_view') },
      { path: 'settings', element: page(screens.settings, 'academy.view') },
      { path: 'certificate-design', element: page(screens.design, 'certificate_template.manage') },
      { path: 'profile', element: page(screens.profile) },
      { path: '*', element: <p className="card py-10 text-center">This page does not exist.</p> },
    ],
  },
])

if (import.meta.hot) {
  import.meta.hot.accept(() => {
    import.meta.hot?.invalidate()
  })
}
