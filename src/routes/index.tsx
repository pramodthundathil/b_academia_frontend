import type { ComponentType } from 'react'
import { lazy } from 'react'
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router'
import { ACCOUNTS_PERMISSIONS, HR_PERMISSIONS, usePanels } from '../components/nav'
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
      {/* Plain, because the academy is not known yet. */}
      <span className="size-9 animate-spin rounded-full border-[3px] border-line border-t-ink-2" />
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
function page(load: () => Promise<{ default: ComponentType }>, permission?: string | string[]) {
  const Screen = lazy(load)
  function Guarded() {
    const can = useCan()
    if (permission && ![permission].flat().some(can)) return <p className="card py-10 text-center">You do not have permission to see this.</p>
    return <Screen />
  }
  return <Guarded />
}

const staffHome = page(screens.dashboard)
const studentHome = page(screens.myCourses)
const trainerHome = page(screens.teach)
function Home() {
  const me = useMe()
  const [first] = usePanels()
  if (first.home !== '/') return <Navigate to={first.home} replace />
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
      ...(['student', 'trainer'] as const).flatMap((kind) => {
        const path = `${kind}s`
        return [
          { path, element: page(async () => ({ default: (await people())[kind] }), `${kind}.view`) },
          { path: `${path}/:id`, element: page(async () => ({ default: (await person())[kind] }), `${kind}.view`) },
        ]
      }),
      { path: 'pending/:kind', element: page(screens.pending) },
      { path: 'my-payments', element: page(screens.myPayments) },
      // Staff and roles moved to HR: old links still work.
      { path: 'staff', element: <Navigate to="/hr/employees" replace /> },
      { path: 'staff/:id', element: <Navigate to="/hr/employees" replace /> },
      { path: 'roles', element: <Navigate to="/hr/roles" replace /> },
      { path: 'courses', element: page(screens.courses, 'course.view') },
      { path: 'books', element: page(screens.books, 'material.upload') },
      { path: 'assignments', element: page(screens.assignments, 'assignment.view') },
      { path: 'exams', element: page(screens.exams, 'exam.view') },
      { path: 'live-classes', element: page(screens.liveClasses, 'live.view') },
      { path: 'enrollments', element: page(screens.enrollments, 'enrollment.view') },
      { path: 'enrollments/:id', element: page(() => import('../features/enrollments/EnrollmentPage'), 'enrollment.view') },
      { path: 'payments', element: page(screens.payments, 'payment.view') },
      { path: 'billing', element: page(screens.billing, 'academy.billing_view') },
      { path: 'settings', element: page(screens.settings, 'academy.view') },
      { path: 'certificate-design', element: page(screens.design, 'certificate_template.manage') },
      { path: 'scorecard-design', element: page(screens.scorecardDesign, 'certificate_template.manage') },
      { path: 'profile', element: page(screens.profile) },
      { path: 'crm', element: page(screens.crm, 'lead.view') },
      { path: 'crm/leads', element: page(screens.leads, 'lead.view') },
      { path: 'crm/leads/:id', element: page(() => import('../features/crm/LeadPage'), 'lead.view') },
      { path: 'crm/follow-ups', element: page(screens.followUps, 'lead.view') },
      { path: 'crm/calls', element: page(screens.calls, 'lead.view') },
      { path: 'crm/whatsapp', element: page(screens.whatsapp, 'lead.view') },
      { path: 'crm/whatsapp/setup', element: page(() => import('../features/crm/WhatsAppSetupPage'), 'crm.manage') },
      { path: 'crm/performance', element: page(screens.performance, 'lead.view') },
      { path: 'crm/performance/items', element: page(() => import('../features/crm/PerformanceItemsPage'), 'lead.view_all') },
      { path: 'crm/performance/:id', element: page(() => import('../features/crm/EmployeePage'), 'lead.view') },
      { path: 'crm/stages', element: page(screens.leadStages, 'crm.manage') },
      { path: 'crm/meta', element: page(() => import('../features/crm/MetaPage'), 'crm.manage') },
      { path: 'crm/integrations', element: page(screens.leadIntegrations, 'crm.manage') },
      { path: 'hr', element: page(screens.hr, HR_PERMISSIONS) },
      { path: 'hr/employees', element: page(screens.employees, 'staff.view') },
      { path: 'hr/employees/:id', element: page(() => import('../features/hr/EmployeePage'), 'staff.view') },
      { path: 'hr/documents', element: page(screens.employeeDocuments, 'employee.view_private') },
      { path: 'hr/leave', element: page(screens.staffLeave, 'staff_leave.view') },
      { path: 'hr/attendance', element: page(screens.staffAttendance, 'staff_attendance.manage') },
      { path: 'hr/payroll', element: page(screens.payroll, 'payroll.view') },
      { path: 'hr/payroll/:id', element: page(() => import('../features/hr/PayrollRunPage'), 'payroll.view') },
      { path: 'hr/payslips/:id', element: page(() => import('../features/hr/PayslipPage'), 'payroll.view') },
      { path: 'hr/pf-esi', element: page(screens.pfEsi, 'payroll.view') },
      { path: 'hr/gratuity', element: page(screens.gratuity, 'salary.view') },
      { path: 'hr/expenses', element: page(screens.expenses, 'expense.view') },
      { path: 'hr/roles', element: page(screens.roles, 'role.view') },
      { path: 'hr/settings', element: page(screens.hrSettings, 'hr.manage') },
      { path: 'accounts', element: page(screens.accounts, ACCOUNTS_PERMISSIONS) },
      { path: 'accounts/payments', element: page(screens.accountsPayments, 'payout.view') },
      { path: 'accounts/payments/:id', element: page(() => import('../features/accounts/PaymentPage'), 'payout.view') },
      { path: 'accounts/bank', element: page(() => import('../features/accounts/BankPage'), ['books.view', 'bank.match']) },
      { path: 'accounts/bank/:id', element: page(() => import('../features/accounts/BankMatchPage'), ['books.view', 'bank.match']) },
      { path: 'accounts/gst', element: page(() => import('../features/accounts/GstPage'), ['books.view', 'gst.manage']) },
      { path: 'accounts/paid', element: page(() => import('../features/accounts/MadePage'), 'books.view') },
      { path: 'accounts/received', element: page(() => import('../features/accounts/ReceivedPage'), ['books.view', 'receipt.manage', 'invoice.manage']) },
      { path: 'accounts/journal', element: page(() => import('../features/accounts/JournalPage'), 'books.view') },
      { path: 'accounts/entries/:id', element: page(() => import('../features/accounts/EntryPage'), 'books.view') },
      { path: 'accounts/vendors', element: page(async () => ({ default: (await import('../features/accounts/PartiesPage')).VendorsPage }), ['books.view', 'bill.manage']) },
      { path: 'accounts/vendors/:id', element: page(async () => ({ default: (await import('../features/accounts/PartiesPage')).VendorPage }), ['books.view', 'bill.manage']) },
      { path: 'accounts/customers', element: page(async () => ({ default: (await import('../features/accounts/PartiesPage')).CustomersPage }), ['books.view', 'invoice.manage']) },
      { path: 'accounts/customers/:id', element: page(async () => ({ default: (await import('../features/accounts/PartiesPage')).CustomerPage }), ['books.view', 'invoice.manage']) },
      { path: 'accounts/bills', element: page(async () => ({ default: (await import('../features/accounts/BillsPage')).BillsPage }), ['books.view', 'bill.manage']) },
      { path: 'accounts/bills/new', element: page(async () => ({ default: (await import('../features/accounts/BillForm')).NewBill }), 'bill.manage') },
      { path: 'accounts/bills/:id', element: page(async () => ({ default: (await import('../features/accounts/BillsPage')).BillPage }), ['books.view', 'bill.manage']) },
      { path: 'accounts/bills/:id/edit', element: page(async () => ({ default: (await import('../features/accounts/BillForm')).EditBill }), 'bill.manage') },
      { path: 'accounts/invoices', element: page(async () => ({ default: (await import('../features/accounts/BillsPage')).InvoicesPage }), ['books.view', 'invoice.manage']) },
      { path: 'accounts/invoices/new', element: page(async () => ({ default: (await import('../features/accounts/BillForm')).NewInvoice }), 'invoice.manage') },
      { path: 'accounts/invoices/:id', element: page(async () => ({ default: (await import('../features/accounts/BillsPage')).InvoicePage }), ['books.view', 'invoice.manage']) },
      { path: 'accounts/invoices/:id/edit', element: page(async () => ({ default: (await import('../features/accounts/BillForm')).EditInvoice }), 'invoice.manage') },
      { path: 'accounts/approvals', element: page(() => import('../features/hr/ApprovalsPage'), ACCOUNTS_PERMISSIONS) },
      { path: 'accounts/vouchers', element: page(screens.vouchers, ['books.view', 'voucher.create']) },
      { path: 'accounts/vouchers/new', element: page(() => import('../features/accounts/VoucherForm'), 'voucher.create') },
      { path: 'accounts/vouchers/:id', element: page(async () => ({ default: (await import('../features/accounts/VouchersPage')).VoucherPage }), ['books.view', 'voucher.create']) },
      { path: 'accounts/vouchers/:id/edit', element: page(async () => ({ default: (await import('../features/accounts/VoucherForm')).EditVoucher }), 'voucher.create') },
      { path: 'accounts/day-book', element: page(screens.dayBook, 'books.view') },
      { path: 'accounts/ledgers', element: page(screens.ledgers, ['books.view', 'books.manage']) },
      { path: 'accounts/ledgers/:id', element: page(async () => ({ default: (await import('../features/accounts/LedgersPage')).LedgerPage }), 'books.view') },
      { path: 'accounts/reports', element: page(() => import('../features/accounts/AccountsReportsPage'), 'books.view') },
      { path: 'accounts/audit', element: page(() => import('../features/accounts/AuditPage'), 'books.audit') },
      { path: 'accounts/settings', element: page(() => import('../features/accounts/AccountsSettingsPage'), ACCOUNTS_PERMISSIONS) },
      { path: 'my-hr', element: page(screens.myHr) },
      { path: 'my-hr/leave', element: page(screens.myLeave) },
      { path: 'my-hr/expenses', element: page(screens.myExpenses) },
      { path: 'my-hr/payslips', element: page(screens.myPayslips) },
      { path: 'my-hr/payslips/:id', element: page(async () => ({ default: (await import('../features/hr/PayslipPage')).MyPayslip })) },
      { path: 'my-hr/documents', element: page(screens.myDocuments) },
      { path: 'hr/approvals', element: page(() => import('../features/hr/ApprovalsPage'), HR_PERMISSIONS) },
      { path: 'hr/requests', element: page(() => import('../features/hr/RequestsPage'), 'hr_request.view') },
      { path: 'hr/recruitment', element: page(() => import('../features/hr/RecruitmentPage'), 'recruitment.manage') },
      { path: 'hr/recruitment/candidates/:id', element: page(async () => ({ default: (await import('../features/hr/RecruitmentPage')).CandidatePage }), 'recruitment.manage') },
      { path: 'hr/tasks', element: page(() => import('../features/hr/TaskList'), 'staff.view') },
      { path: 'hr/leaving', element: page(() => import('../features/hr/LeaversPage'), 'payroll.pay') },
      { path: 'hr/leaving/:id', element: page(async () => ({ default: (await import('../features/hr/LeaversPage')).LeaverPage }), 'payroll.pay') },
      { path: 'hr/letters', element: page(() => import('../features/hr/LettersPage'), 'letter.manage') },
      { path: 'hr/letters/:id', element: page(async () => ({ default: (await import('../features/hr/LettersPage')).LetterPage }), 'letter.manage') },
      { path: 'hr/assets', element: page(() => import('../features/hr/AssetsPage'), 'asset.manage') },
      { path: 'hr/loans', element: page(() => import('../features/hr/LoansPage'), ['loan.view', 'payroll.view']) },
      { path: 'hr/performance', element: page(() => import('../features/hr/PerformancePage'), 'performance.manage') },
      { path: 'hr/performance/reviews/:id', element: page(async () => ({ default: (await import('../features/hr/PerformancePage')).HrReviewPage }), 'performance.manage') },
      { path: 'hr/training', element: page(() => import('../features/hr/TrainingPage'), 'training.manage') },
      { path: 'hr/training/:id', element: page(async () => ({ default: (await import('../features/hr/TrainingPage')).TrainingDetail }), 'training.manage') },
      { path: 'hr/notices', element: page(() => import('../features/hr/NoticesPage'), 'hr_notice.manage') },
      { path: 'hr/notices/:id', element: page(async () => ({ default: (await import('../features/hr/NoticesPage')).NoticePage }), 'hr_notice.manage') },
      { path: 'hr/feedback', element: page(() => import('../features/hr/FeedbackPage'), 'feedback.view') },
      { path: 'hr/reports', element: page(() => import('../features/hr/ReportsPage'), 'staff.view') },
      { path: 'my-hr/approvals', element: page(() => import('../features/hr/ApprovalsPage')) },
      { path: 'my-hr/requests', element: page(async () => ({ default: (await import('../features/hr/RequestsPage')).MyRequests })) },
      { path: 'my-hr/attendance', element: page(() => import('../features/hr/Calendar')) },
      { path: 'my-hr/loans', element: page(async () => ({ default: (await import('../features/hr/LoansPage')).MyLoans })) },
      { path: 'my-hr/letters/:id', element: page(async () => ({ default: (await import('../features/hr/LettersPage')).MyLetterPage })) },
      { path: 'my-hr/reviews', element: page(async () => ({ default: (await import('../features/hr/PerformancePage')).MyReviewsPage })) },
      { path: 'my-hr/reviews/team/:id', element: page(async () => ({ default: (await import('../features/hr/PerformancePage')).TeamReviewPage })) },
      { path: 'my-hr/reviews/:id', element: page(async () => ({ default: (await import('../features/hr/PerformancePage')).MyReviewPage })) },
      { path: 'my-hr/goals', element: page(async () => ({ default: (await import('../features/hr/PerformancePage')).MyGoalsPage })) },
      { path: 'my-hr/trainings', element: page(async () => ({ default: (await import('../features/hr/TrainingPage')).MyTrainings })) },
      { path: 'my-hr/trainings/:id', element: page(async () => ({ default: (await import('../features/hr/TrainingPage')).TrainingCertificate })) },
      { path: 'my-hr/interviews', element: page(async () => ({ default: (await import('../features/hr/RecruitmentPage')).MyInterviews })) },
      { path: 'my-hr/notices', element: page(async () => ({ default: (await import('../features/hr/NoticesPage')).MyNotices })) },
      { path: 'my-hr/notices/:id', element: page(async () => ({ default: (await import('../features/hr/NoticesPage')).MyNotice })) },
      { path: 'my-hr/assets', element: page(async () => ({ default: (await import('../features/hr/AssetsPage')).MyAssets })) },
      { path: 'my-hr/feedback', element: page(async () => ({ default: (await import('../features/hr/FeedbackPage')).MyFeedback })) },
      { path: '*', element: <p className="card py-10 text-center">This page does not exist.</p> },
    ],
  },
])

if (import.meta.hot) {
  import.meta.hot.accept(() => {
    import.meta.hot?.invalidate()
  })
}
