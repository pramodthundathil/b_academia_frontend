import type { WorkFile } from '../../lib/types'
import type { Bill, Voucher } from '../accounts/types'

export type Account = { id: string; status: string; role: string; role_id: string; kind: 'trainer' | 'staff' }
export type Employee = {
  id: string
  code: string
  name: string
  email: string
  phone: string | null
  department_id: string | null
  department: string
  job_title: string
  type: string
  type_label: string
  manager_id: string | null
  manager: string
  shift_id: string | null
  shift: string
  joined_on: string
  probation_ends_on: string | null
  confirmed_on: string | null
  contract_ends_on: string | null
  left_on: string | null
  exit_reason: string
  exit_label: string
  exit_note: string
  account: Account | null
}
export type Private = {
  date_of_birth: string | null
  gender: string
  address: string
  emergency_name: string
  emergency_phone: string
  pan: string
  aadhaar_last4: string
  bank_name: string
  bank_account: string
  bank_ifsc: string
  pf_member: boolean
  pf_on_full_wage: boolean
  eps_member: boolean
  uan: string
  esi_member: boolean
  esi_number: string
}
export type EmployeeDocument = {
  id: string
  employee: string
  employee_id: string
  kind: string
  kind_label: string
  title: string
  file_name: string
  size: number
  expires_on: string | null
  added_by: string
  created_at: string
  link: string
}
export type Component = { id: string; name: string; kind: 'earning' | 'deduction'; is_wage: boolean; goes_to: '' | 'tds' | 'pt'; is_active: boolean; order: number }
export type Salary = {
  id: string
  starts_on: string
  note: string
  by: string
  gross: string
  lines: { component: string; name: string; kind: Component['kind']; is_wage: boolean; amount: string }[]
}
export type Balance = { id: string; name: string; year: number; granted: number; carried: number; adjusted: number; taken: number; waiting: number; left: number; note: string }
export type LeaveRequest = {
  id: string
  employee: string
  employee_id: string
  type: string
  is_paid: boolean
  first: string
  last: string
  half_day: boolean
  days: number
  reason: string
  status: 'requested' | 'approved' | 'declined' | 'cancelled'
  decided_by: string
  decided_at: string | null
  decision_note: string
  created_at: string
  approval: Trail | null
}
export type LeaveType = { id: string; name: string; is_paid: boolean; days_a_year: string; carry_most: string; pays_out: boolean; is_active: boolean }
export type Mark = { id: string; code: string; name: string; department: string; status: '' | 'present' | 'half_day' | 'absent' | null; on_leave: string | null; on_half_leave: boolean | null; shift: string; in_at: string | null; out_at: string | null; late: number | null; early: number | null; in_place: string | null; out_place: string | null }
export type Claim = {
  payout: Payout | null
  id: string
  employee: string
  employee_id: string
  category: string
  spent_on: string
  amount: string
  approved_amount: string | null
  about: string
  status: 'requested' | 'approved' | 'paid' | 'declined' | 'cancelled'
  status_label: string
  decided_by: string
  decision_note: string
  with_salary: boolean
  payroll_month: string | null
  paid_on: string | null
  reference: string
  receipts: WorkFile[]
  created_at: string
  approval: Trail | null
}
export type Payroll = {
  payout?: Payout | null
  id: string
  month: string
  status: 'draft' | 'approved' | 'paid'
  people: number
  net: string | null
  approved_by: string
  approved_at: string | null
  paid_on: string | null
  method_label: string
  reference: string
}
type Sum =
  | 'gross' | 'deductions' | 'reimbursed' | 'net' | 'pf_wages' | 'pf_employee' | 'pf_employer' | 'eps' | 'edli' | 'pf_admin' | 'pf_cost' | 'pf_total'
  | 'esi_employee' | 'esi_employer' | 'esi_total' | 'tds' | 'pt' | 'loans' | 'other_deductions' | 'cost'
export type PayrollRun = Payroll & { totals: Record<Sum, number>; without_salary: number; to_check: number }
export type PayslipRow = {
  id: string
  month: string
  status: Payroll['status']
  employee_id: string
  name: string
  code: string
  job_title: string
  department: string
  month_days: number
  unpaid_days: number
  paid_days: number
  gross: string
  deductions: string
  reimbursed: string
  net: string
  wages: string
  pf_wages: string
  pf_employee: string
  pf_employer: string
  eps_wages: string
  eps: string
  edli: string
  esi_employee: string
  esi_employer: string
  uan: string
  esi_number: string
  /** Only for HR. */
  warnings?: string[]
}
export type Payslip = PayslipRow & {
  pan: string
  bank_name: string
  bank_account: string
  bank_ifsc: string
  paid_on: string | null
  method_label: string
  lines: { id: string; kind: 'earning' | 'deduction' | 'reimbursement'; name: string; amount: string; by_hand: boolean }[]
  to_date: Record<'gross' | 'pf' | 'net_pay' | 'tds', number>
}
export type Gratuity = {
  payout: Payout | null
  id: string
  name: string
  code: string
  type_label: string
  joined_on: string
  left_on: string | null
  wages: string
  years: string
  amount: string
  is_due: boolean
  due_from: string | null
  paid: { amount: string; paid_on: string; note: string; method_label: string; reference: string; wages: string; years: string } | null
}
export type HrSettings = Record<
  | 'wage_floor' | 'pf_rate' | 'eps_rate' | 'edli_rate' | 'pf_admin_rate' | 'pf_admin_minimum' | 'pf_ceiling' | 'esi_rate' | 'esi_employer_rate' | 'esi_ceiling'
  | 'esi_free_daily_wage' | 'hours_a_day' | 'overtime_times' | 'gratuity_most' | 'pf_code' | 'esi_code',
  string
> & { week_off: number[]; leave_year_month: number; pf_on: boolean; esi_on: boolean; gratuity_years: number; notice_days: number; remind_days: number; check_in_on: boolean; check_in_place: boolean; show_birthdays: boolean }
export type Department = { id: string; name: string; head: string | null; head_name: string; people: number }
export type Holiday = { id: string; day: string; name: string }
export type ExpenseCategory = { id: string; name: string; most: string | null; is_active: boolean }
export type HrDashboard = {
  numbers: Partial<Record<'working' | 'joined' | 'contract_ending' | 'no_salary' | 'leave_waiting' | 'on_leave' | 'claims_waiting' | 'claims_to_pay' | 'documents_ending' | 'probation_ending' | 'to_approve' | 'requests_waiting' | 'loans_to_give' | 'tasks_open' | 'feedback_open', number>>
  departments?: { id: string | null; name: string; people: number }[]
  payroll?: Pick<Payroll, 'id' | 'month' | 'status' | 'people' | 'net'> | null
}
export type MyHr = {
  employee: Employee
  private: Private
  balances: Balance[]
  holidays: Holiday[]
  payslip: PayslipRow | null
  today: string
  check_in: { is_on: boolean; asks_place: boolean; in_at: string | null; out_at: string | null }
  shift: Shift | null
  to_approve: number
  celebrations: { name: string; day: string; years: number | null }[]
}

// --- approvals and requests -------------------------------------------------------------------
export type Kind = 'leave' | 'expense' | 'loan' | 'attendance' | 'overtime' | 'profile' | 'resignation' | 'other' | BookKind
/** What Accounts decides, in the same inbox. */
export type BookKind = 'voucher' | 'pay_salary' | 'pay_claim' | 'pay_loan' | 'pay_exit' | 'bill' | 'pay_vendor'
export type Step = { label: string; status: 'later' | 'waiting' | 'approved' | 'declined' | 'cancelled'; by: string; acted_at: string | null; note: string }
/** Who has to agree to a request, and who has. */
export type Trail = { id: string; steps: Step[]; waiting_for: string; can_act: boolean; is_own: boolean }
/** Where the payment of something HR approved is, in Accounts. */
export type Payout = { id: string; status: 'waiting' | 'approved' | 'paid' | 'declined' | 'cancelled'; status_label: string; amount: string; note: string; waiting_for: string; paid_on: string | null; can_ask_again: boolean; can_take_back: boolean }
export type InboxItem = { id: string; kind: Kind; kind_label: string; employee: string; summary: string; status: Step['status']; result: Step['status']; asked_at: string; acted_at: string | null; note: string; approval: Trail }
export type StaffRequest = {
  id: string
  employee: string
  employee_id: string
  kind: Kind
  kind_label: string
  status: LeaveRequest['status']
  summary: string
  day: string | null
  amount: string | null
  months: number | null
  hours: string | null
  data: { status?: string; in_time?: string; out_time?: string; topic?: string; changes?: Record<string, string | null> }
  reason: string
  decision_note: string
  created_at: string
  approval: Trail | null
}
export type About = { leave?: string; left?: number; waiting?: number; amount?: string; receipts?: WorkFile[]; request?: StaffRequest; voucher?: Voucher; bill?: Bill }
export type RuleStep = { who: 'manager' | 'head' | 'role' | 'person'; role: string | null; role_name: string; person: string | null; person_name: string; above: string | null }
export type Rule = { kind: Kind; label: string; steps: RuleStep[] }

// --- loans, leaving, lists and letters ---------------------------------------------------------
export type Loan = { id: string; employee: string; employee_id: string; amount: string; instalment: string; starts_on: string; repaid: string; left: string; note: string; paid_on: string | null; method_label: string; reference: string; payout: Payout | null }
export type LoanFull = Loan & { repayments: { id: string; day: string; amount: string; how: string; reference: string }[] }
export type Extra = { id: string; employee: string; employee_id: string; month: string; kind: 'earning' | 'deduction'; name: string; amount: string; by: string }
export type Leaver = { id: string; name: string; code: string; left_on: string; exit_label: string; tasks_left: number; settlement: '' | 'open' | 'paid'; payout: Payout | null }
export type LeaverFull = Leaver & {
  to_check: string[]
  found: { lines: { id: string; kind: 'earning' | 'deduction'; source: 'hand' | 'gratuity' | 'leave' | 'loan'; name: string; amount: string }[]; net: string; paid_on: string | null; method_label: string; reference: string; note: string } | null
}
export type Task = { id: string; employee: string; employee_id: string; when: 'joining' | 'leaving'; name: string; done_at: string | null; done_by: string }
export type TaskTemplate = { id: string; when: Task['when']; name: string; order: number }
export type JobChange = { id: string; day: string; what: string; old: string; new: string; by: string }
export type LetterTemplate = { id: string; name: string; body: string }
export type LetterRow = { id: string; number: number; title: string; employee: string; day: string; by: string }
export type Letter = LetterRow & { body: string }
export type Shift = { id: string; name: string; starts: string; ends: string; grace: number; is_flexible: boolean; is_active: boolean }
export type CalendarDay = { day: string; status: '' | 'present' | 'half_day' | 'absent'; in_at: string | null; out_at: string | null; late: number; early: number; leave: string; half_leave: boolean; holiday: string; is_off: boolean }

// --- hiring, reviews, training and the rest ------------------------------------------------------
export type Vacancy = { id: string; title: string; department: string | null; department_name: string; type: string; type_label: string; openings: number; about: string; closes_on: string | null; is_open: boolean; people: number; hired: number }
export type Stage = 'applied' | 'shortlisted' | 'interview' | 'selected' | 'rejected' | 'hired'
export type Candidate = { id: string; vacancy_id: string; vacancy: string; name: string; email: string; phone: string; source: string; note: string; stage: Stage; stage_label: string; score: number | null; employee_id: string | null; created_at: string }
export type Interview = { id: string; candidate_id: string; candidate: string; vacancy: string; interviewer: string; at: string; place: string; score: number | null; feedback: string; note?: string; files?: WorkFile[] }
export type CandidateFull = Candidate & { files: WorkFile[]; interviews: Interview[] }
export type Criterion = { id: string; name: string; whom: '' | 'trainer' | 'staff'; weight: number; is_active: boolean }
export type Round = { id: string; name: string; first: string; last: string; is_open: boolean; people: number; done: number }
export type ReviewRow = { id: string; round: string; is_open: boolean; employee: string; employee_id: string; department: string; reviewer: string; status: 'self' | 'manager' | 'done'; rating: number | null; advice?: string; advice_label?: string; raise_percent?: string | null }
export type Review = ReviewRow & { scores: { id: string; name: string; weight: number; own: number | null; given: number | null }[]; own_words: string; feedback: string }
export type Goal = { id: string; employee: string; employee_name: string; name: string; target: string; reached: string; unit: string; due_on: string }
export type Training = { id: string; name: string; about: string; given_by: string; place: string; first: string; last: string; people: number; completed: number }
export type Trainee = { id: string; employee: string; training: string; training_id: string; given_by: string; about: string; place: string; first: string; last: string; status: 'planned' | 'attended' | 'completed' | 'absent'; score: number | null; academy: string }
export type Asset = { id: string; name: string; kind: string; kind_label: string; tag: string; value: string | null; note: string; status: 'free' | 'lent' | 'damaged' | 'gone'; holder: string; holder_id: string | null }
export type AssetMove = { id: string; what: string; employee: string; day: string; note: string; by: string }
export type NoticeRow = { id: string; kind: 'news' | 'circular' | 'policy'; kind_label: string; title: string; department: string; must_agree: boolean; by: string; created_at: string; read?: number; agreed?: number; is_read?: boolean; agreed_at?: string | null }
export type Notice = NoticeRow & { body: string; files: WorkFile[] }
export type Reader = { id: string; name: string; code: string; read_at: string | null; agreed_at: string | null }
export type Feedback = { id: string; kind: 'complaint' | 'idea' | 'other'; kind_label: string; body: string; employee: string; answer: string; closed_at: string | null; created_at: string }
type Named = { name: string; people: number }
export type Report = {
  months: { month: string; joined: number; left: number; people: number }[]
  active: number
  inactive: number
  turnover: number
  types: Named[]
  departments: Named[]
  cost?: { month: string; amount: string }[]
  attendance?: { month: string; percent: number | null; late: number }[]
  leave?: { name: string; days: number }[]
  hiring?: { open_vacancies: number; stages: Named[] }
}
