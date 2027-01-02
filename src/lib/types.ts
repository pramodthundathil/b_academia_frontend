// Shapes returned by the API (b_accademia/api/serializers.py).

export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] }
export type Option = { value: string; label: string }
export type AcademyOption = { id: string; name: string; role: string }

export type Me = {
  user: { full_name: string; email: string }
  role: { name: string; base_type: string }
  permissions: string[]
  /** Has an HR record, so leave and payslips of their own. */
  is_employee: boolean
  academy: {
    id: string
    name: string
    status: string
    timezone: string
    currency: string
    primary_color: string
    logo?: string
    secondary_color: string
    trial_days_left: number | null
    razorpay_key_id?: string
    razorpay_configured?: boolean
  }
  academies: AcademyOption[]
}

export type Member = {
  id: string
  full_name: string
  email: string
  phone: string | null
  role: string
  role_id: string
  status: string
  joined_at: string | null
  created_at: string
}

export type Role = {
  id: string
  name: string
  base_type: string
  is_system: boolean
  permissions: string[]
  people: number
}

export type Category = { id: string; name: string }

export type Course = {
  id: string
  title: string
  description: string
  category: string | null
  category_name: string
  level: string
  language: string
  status: string
  access_months: number
  pass_percentage: number
  certificate_enabled: boolean
  /** A link to its picture, or empty. */
  image: string
  students: number
  created_at: string
  /** Only in lists. */
  trainer_names?: string[]
}
export type CourseDetail = Course & { trainers: Member[]; missing_to_publish: string[] }

// --- a course as its teachers see it
export type Topic = {
  id: string
  title: string
  description: string
  is_published: boolean
  is_required: boolean
  duration_minutes: number
  recordings: number
  references: number
}
export type Lesson = { id: string; title: string; description: string; is_published: boolean; topics: Topic[] }
export type Subject = {
  id: string
  title: string
  description: string
  is_published: boolean
  /** Each lesson opens only when the one before it is complete. */
  is_sequential: boolean
  lessons: Lesson[]
}
export type Material = {
  id: string
  kind: 'recording' | 'reference' | 'link'
  title: string
  description: string
  is_required: boolean
  related_video: string | null
  topic: string
  topic_id: string | null
  file_name: string
  size: number
  duration_seconds: number
  /** How to show it: video, pdf, image, audio, text. Empty means download only. */
  view: string
  progress?: Watched | null
  link: string
  mine: boolean
  by: string
  created_at: string
  status: 'draft' | 'published' | 'archived'
  /** Of a PDF. 0 is not known. */
  page_count: number
  /** The picture on the front of a book, or empty. */
  cover: string
}
/** In a list across courses. */
export type LibraryMaterial = Material & { course: string; course_id: string; /** Empty when it is for the whole course. */ subject: string; subject_id: string | null }
/** A subject to choose, in a list across courses. */
export type SubjectRow = { id: string; title: string; course: string; course_id: string }
/** A lesson or topic to choose. */
export type LessonRow = { id: string; title: string; subject: string }
export type TopicRow = LessonRow & { lesson: string }
export type TopicDetail = Topic & { materials: Material[] }

// --- a course as one student sees it
export type State = 'locked' | 'open' | 'in_progress' | 'completed'
type Count = { done: number; total: number }
export type LearnTopic = Count & {
  id: string
  title: string
  is_required: boolean
  minutes: number
  videos: number
  files: number
  state: State
}
export type LearnLesson = Count & {
  id: string
  title: string
  description: string
  state: State
  /** The lesson to finish first, when this one is locked. */
  locked_by: string
  percent: number
  topics: LearnTopic[]
}
export type LearnSubject = Count & {
  id: string
  title: string
  description: string
  is_sequential?: boolean
  has_access?: boolean
  payment_status?: string
  subject_access_id?: string
  amount?: string
  percent: number
  lessons_done: number
  lessons: LearnLesson[]
}
export type CourseTree = Count & {
  percent: number
  subjects: LearnSubject[]
  /** Where "Continue" goes. */
  next: { id: string; subject: string; lesson: string; topic: string; video: string; position: number } | null
}
export type LearnCourse = CourseTree & {
  enrollment_id: string
  title: string
  description: string
  image: string
  access_expires_at: string
  materials: Material[]
}
/** `position` is the page of a book, or seconds into a recording. */
export type ReadingProgress = { reading_seconds: number; bookmarked: boolean; completed: boolean; percent: number; position: number }
export type Watched = ReadingProgress & {
  ranges: [number, number][]
}
export type ReadingUpdate = { seconds?: number; bookmarked?: boolean; complete?: boolean; page?: number }
/** Saves what a student read. `closing` lets it finish even if the page is going away. */
export type SaveReading = (update: ReadingUpdate, closing?: boolean) => Promise<ReadingProgress>
export type LearnMaterial = Material & { progress: Watched | null }
export type LearnTopicDetail = Topic & { materials: LearnMaterial[] }
export type MyCourse = Enrollment & { description: string; image: string; percent: number; last_active: string | null }
export type Seen = {
  id: string
  title: string
  kind: Material['kind']
  topic: string
  topic_id: string | null
  lesson: string
  subject: string
  percent: number
  position: number
  watched_seconds: number
  flagged: boolean
  last_seen_at: string
  completed_at: string | null
  /** Only in a list over several courses. */
  course?: string
}
export type StudentProgress = Count & {
  id: string
  student: string
  student_email: string
  percent: number
  last_active: string | null
  access_expires_at: string
}
/** The numbers on a student's page. A part is missing when this person may not see it. */
export type StudentSummary = {
  progress?: Count & { courses: number; percent: number; seconds: number; last_active: string | null }
  exams?: { taken: number; marked: number; passed: number; to_mark: number; missed: number; average: number | null }
  assignments?: { handed_in: number; marked: number; to_mark: number; returned: number; late: number }
  attendance?: { held: number; present: number; left_early: number; missed: number; seconds: number }
  /** The academy only, never trainers. */
  fees?: { paid: string; payments: number; due: string; unpaid: number }
}
/** One course of one student; `id` is the enrolment. */
export type StudentCourse = Count & {
  id: string
  course: string
  /** Empty when the course was deleted. */
  course_id: string | null
  status: string
  starts_at: string
  access_expires_at: string
  last_active: string | null
  percent: number
}
export type StudentClass = {
  id: string
  title: string
  course: string
  course_id: string
  subject: string
  scheduled_at: string
  status: LiveAttendanceStatus
  joined_at: string | null
  left_at: string | null
  duration_seconds: number
}
/** The numbers on a trainer's page. A part is missing when this person may not see it. */
export type TrainerSummary = {
  courses?: { total: number; published: number }
  files?: { total: number; videos: number }
  classes?: { total: number; ended: number; live: number; upcoming: number; cancelled: number; seconds: number; average_attendance: number | null }
  students?: { total: number; percent: number }
  assignments?: { total: number; to_mark: number; marked_by_trainer: number }
  exams?: { total: number; to_mark: number; requests: number; marked_by_trainer: number; average: number | null }
}
export type TrainerCourse = { id: string; title: string; status: string; students: number; percent: number; classes_held: number; to_mark: number }
export type TrainerStudent = StudentCourse & { student: string; student_id: string; student_email: string }
export type AuditEntry = {
  id: string
  /** For example "live_class.started". */
  action: string
  what: string
  changes: { field: string; old: unknown; new: unknown }[]
  reason: string
  ip: string | null
  created_at: string
}
export type StudentTree = CourseTree & { student: string; course: string; course_id: string }

export type StudentPlan = {
  id: string
  course: string
  subject: string | null
  subject_title: string
  name: string
  type: string
  type_label: string
  price: string
  grace_days: number
  is_active: boolean
}

export type Payment = {
  id: string
  student: string
  course: string
  subject: string
  subject_id: string | null
  enrollment_id: string
  amount: string
  currency: string
  method_label: string
  reference: string
  paid_at: string
  recorded_by: string
}

export type MyPayment = Pick<Payment, 'id' | 'course' | 'amount' | 'currency' | 'method_label' | 'reference' | 'paid_at'>

export type SubjectAccess = {
  id: string
  subject_id: string
  subject: string
  plan_id: string
  plan: string
  amount: string
  payment_status: 'free' | 'pending' | 'paid' | 'waived'
  has_access: boolean
  subscription_valid_until: string | null
  granted_at: string | null
}

export type Enrollment = {
  id: string
  student: string
  student_id: string
  student_email: string
  course: string
  /** Empty when the course was deleted. */
  course_id: string | null
  course_deleted: boolean
  /** Only in the academy's list. */
  trainer_names?: string[]
  course_status: 'draft' | 'published' | 'archived' | null
  plan: string
  plan_price: string
  currency: string
  recurring: boolean
  status: string
  access_scope: 'course' | 'subjects'
  payment_status: 'free' | 'pending' | 'partial' | 'paid' | 'waived'
  has_access: boolean
  starts_at: string
  access_expires_at: string
  subscription_valid_until: string | null
  subject_accesses: SubjectAccess[]
  created_at: string
}
export type EnrollmentDetail = Enrollment & {
  logs: {
    id: string
    action: string
    reason: string
    old_value: string
    new_value: string
    by: string
    created_at: string
  }[]
  payments?: Payment[]
}

export type Dashboard = {
  counts: { label: string; link: string; value: number }[]
  recent?: Enrollment[]
  expiring?: Enrollment[]
  revenue_30_days?: string
}

export type Subscription = {
  plan: string
  period: string
  status: string
  trial_ends_at: string | null
  trial_days_left: number | null
  paid_ahead: boolean
  paid_until: string | null
  discount: string
  next_bill: string
  next_bill_gst: string
  usage: { label: string; used: number; limit: number; percent: number; bar: number; state: 'ok' | 'warn' | 'bad' }[]
}

export type Invoice = {
  id: string
  number: string
  plan: string
  period_label: string
  status: string
  currency: string
  amount: string
  tax: string
  total: string
  issued_at: string
  due_at: string
  paid_at: string | null
}

export type AcademySettings = {
  id: string
  name: string
  timezone: string
  legal_name: string
  gstin: string
  billing_address: string
  state: string
  razorpay_key_id: string
  razorpay_configured: boolean
  states: Option[]
}
export type Branding = {
  logo: string
  primary_color: string
  secondary_color: string
  support_email: string
  support_phone: string
}

// --- assignments and exams
export type WorkFile = { id: string; file_name: string; size: number; view: string; link: string }
export type Assignment = {
  id: string
  subject: string
  subject_title: string
  lesson: string | null
  lesson_title: string
  course_id: string
  course_title: string
  title: string
  instructions: string
  answer_type: 'both' | 'text' | 'file'
  max_marks: number
  due_at: string | null
  allow_late: boolean
  is_published: boolean
  handed_in: number
  to_mark: number
}
export type SubmissionRow = {
  id: string
  student: string
  course: string
  course_id: string
  trainer_names: string[]
  assignment: string
  assignment_id: string
  max_marks: number
  status: 'submitted' | 'returned' | 'graded'
  submitted_at: string | null
  is_late: boolean
  marks: string | null
}
export type Submission = SubmissionRow & {
  instructions: string
  text: string
  files: WorkFile[]
  feedback: string
  graded_by: string
  graded_at: string | null
}
export type Question = {
  id: string
  kind: 'single' | 'multiple' | 'text'
  prompt: string
  options: string[]
  /** Positions in `options`. */
  correct: number[]
  marks: string
  negative_marks: string
}
export type ExamLesson = { id: string; title: string; subject: string; is_published: boolean }
export type Exam = {
  id: string
  course: string
  course_title: string
  /** The first subject it covers. */
  subject: string | null
  subject_title: string
  lessons: ExamLesson[]
  title: string
  instructions: string
  duration_minutes: number
  pass_percentage: number
  max_attempts: number
  needs_approval: boolean
  reattend_wait_days: number
  is_published: boolean
  questions_count: number
  total_marks: string
  requests: number
  to_mark: number
  taken: number
}
export type ExamDetail = Exam & { questions: Question[] }
export type ExamActivity = {
  id: string
  action: string
  action_label: string
  attempt_id: string | null
  actor: string
  note: string
  details: Record<string, unknown>
  created_at: string
}
export type ExamActivityRow = ExamActivity & {
  student: string
  enrollment_id: string
  exam: string
  exam_id: string
}
export type AttemptRow = {
  id: string
  student: string
  exam: string
  exam_id: string
  course: string
  course_id: string
  trainer_names: string[]
  status: 'requested' | 'approved' | 'declined' | 'missed' | 'started' | 'submitted' | 'marked'
  wanted_at: string | null
  note: string
  is_reschedule: boolean
  is_reattend: boolean
  rescheduled_at: string | null
  reschedule_count: number
  opens_at: string | null
  closes_at: string | null
  missed_at: string | null
  reply: string
  started_at: string | null
  submitted_at: string | null
  score: string | null
  max_score: string | null
  percent: number | null
  passed: boolean | null
}
/** A question with one student's answer. `got` is missing until the exam is marked. */
export type Answered = Omit<Question, 'correct'> & {
  correct?: number[]
  chosen: number[]
  text: string
  files: WorkFile[]
  got?: string | null
  comment?: string
}
export type AttemptDetail = AttemptRow & { questions: Answered[]; activities?: ExamActivity[] }

// --- the same, as one student sees them
export type MyAssignmentRow = {
  id: string
  title: string
  subject: string
  subject_id: string
  lesson: string
  due_at: string | null
  allow_late: boolean
  max_marks: number
  state: 'todo' | 'draft' | 'closed' | 'submitted' | 'returned' | 'graded'
  marks: string | null
}
export type MyAssignment = MyAssignmentRow & {
  instructions: string
  answer_type: Assignment['answer_type']
  work: { text: string; files: WorkFile[]; submitted_at: string | null; is_late: boolean; feedback: string }
}
export type MyAttempt = Omit<AttemptRow, 'student' | 'exam' | 'exam_id' | 'course_id'> & { ends_at: string | null }
export type MyExam = {
  id: string
  title: string
  instructions: string
  lessons: ExamLesson[]
  duration_minutes: number
  pass_percentage: number
  max_attempts: number
  needs_approval: boolean
  questions_count: number
  total_marks: string
  state: 'locked' | 'open' | 'request' | 'requested' | 'declined' | 'scheduled' | 'ready' | 'missed' | 'cooldown' | 'in_progress' | 'awaiting' | 'finished'
  /** Lessons to finish first. */
  missing: { id: string; title: string; subject: string; state: State }[]
  can_start: boolean
  can_request: boolean
  can_reschedule: boolean
  can_reattend: boolean
  reattend_wait_days: number
  last_attended_at: string | null
  reattend_available_at: string | null
  reattend_wait_seconds: number
  used: number
  attempt: MyAttempt | null
  best: MyAttempt | null
  last: MyAttempt | null
  activities: ExamActivity[]
}
export type MyPaper = MyAttempt & { exam: string; exam_id: string; instructions: string; seconds_left: number; questions: Answered[] }
export type Score = { marks: number; out_of: number; percent: number; grade: string }
export type MyMarks = {
  exams: { id: string; title: string; subjects: string[]; total_marks: string; status: '' | 'started' | 'submitted' | 'marked'; result: MyAttempt | null; score: Score | null }[]
  assignments: { id: string; title: string; total: number; handed_in: number; marks: number | null; out_of: number | null }[]
  /** Of what has been marked so far. */
  totals: { exams: Score | null; assignments: Score | null; all: Score | null }
}
/** An assignment on a score card. */
export type AssignmentMarks = Pick<MyAssignmentRow, 'id' | 'title' | 'subject' | 'max_marks' | 'state'> & { score: Score | null }

// --- score cards and certificates
/** `id` is the enrolment. */
export type ScoreCardRow = Count & {
  id: string
  student: string
  student_email: string
  course: string
  course_id: string
  status: string
  percent: number
  has_certificate: boolean
}
export type ScoreCard = ScoreCardRow &
  MyMarks & {
    certificate_enabled: boolean
    /** Null until the academy issues it. */
    certificate: { number: string; issued_at: string } | null
    papers: Record<PaperKind, PaperState>
  }
/** What the academy designs, and issues to a student. */
export type PaperKind = 'certificate' | 'scorecard'
export type PaperState = {
  held: { number: string; issued_at: string } | null
  /** Waiting for an answer, or declined. */
  request: { id: string; status: 'requested' | 'declined'; note: string; reply: string; created_at: string } | null
}
export type PaperRequest = { id: string; enrollment_id: string; student: string; course: string; trainer_names: string[]; kind: PaperKind; status: string; note: string; created_at: string }
/** The marks on a score card, as they were on the day it was issued. */
export type PaperMarks = {
  exams: { title: string; subjects: string[]; total_marks: number; status: '' | 'started' | 'submitted' | 'marked'; passed: boolean | null; score: Score | null }[]
  /** One for each subject. */
  assignments: { title: string; score: Score | null }[]
  totals: MyMarks['totals']
  progress: number
}
export type CertificatePaper = {
  id: string
  kind: PaperKind
  marks: PaperMarks | null
  number: string
  student_name: string
  course_title: string
  issued_at: string
  academy: string
} & CertificateLook
/** Places and sizes are in millimetres from the top left of the page; letter sizes are in points. */
type Box = { x: number; y: number; w: number; h: number }
export type TextItem = Box & {
  type: 'text'
  text: string
  size: number
  font: 'poppins' | 'inter' | 'serif' | 'montserrat' | 'playfair' | 'cormorant' | 'cinzel' | 'merriweather' | 'vibes' | 'dancing' | 'pirata'
  /** Older designs have none, which means as typed. */
  case?: 'none' | 'upper' | 'lower' | 'title' | 'sentence' | 'pascal' | 'camel'
  bold: boolean
  italic: boolean
  align: 'left' | 'center' | 'right'
  color: string
}
export type ImageItem = Box & { type: 'image'; image: string }
export type ShapeItem = Box & { type: 'shape'; color: string }
export type TableColumn = 'subject' | 'marks' | 'out_of' | 'percent' | 'grade' | 'result'
/** The marks on a score card. */
export type TableItem = Box & { type: 'table'; size: number; font: TextItem['font']; color: string; head_color: string; columns: TableColumn[] }
export type CertificateItem = TextItem | ImageItem | ShapeItem | TableItem
export type CertificateLayout = {
  page: 'landscape' | 'portrait'
  background: string
  border: 'none' | 'single' | 'double' | 'rounded' | 'rounded_double' | 'scoop' | 'deco' | 'beads' | 'floral' | 'wave' | 'key' | 'ribbon'
  border_color: string
  /** The second colour. Without one, the border is all one colour. */
  border_accent?: string
  /** From the back of the page to the front. */
  items: CertificateItem[]
}
/** `images` holds a link for each picture in the layout. */
export type CertificateLook = { layout: CertificateLayout; images: Record<string, string> }
export type CertificateDesign = CertificateLook & { starters: { name: string; layout: CertificateLayout }[] }
export type CertificateImage = { id: string; kind: string; file_name: string; link: string }

// --- live classes & notifications
export type LiveClassStatus = 'scheduled' | 'live' | 'ended' | 'cancelled'
export type ClassRecording = {
  id: string
  status: 'recording' | 'processing' | 'ready' | 'failed'
  started_by: string
  started_at: string
  stopped_at: string | null
  completed_at: string | null
  duration_seconds: number
  file_size: number
  error: string
  /** The video in the topic. Null until it is ready, and after it is deleted. */
  material: string | null
}

export type LiveClass = {
  id: string
  course: string
  course_title: string
  subject: string
  subject_title: string
  lesson: string
  lesson_title: string
  topic: string | null
  topic_title: string
  title: string
  description: string
  scheduled_at: string
  duration_minutes: number
  status: LiveClassStatus
  host_name: string
  max_participants: number
  /** What really applies: the smaller of the class's limit and the server's. */
  room_limit: number
  recording_enabled: boolean
  room_name: string
  started_at: string | null
  ended_at: string | null
  cancelled_at: string | null
  attended_count: number
  present_count: number
  recording: Material | null
  created_at: string
}
export type LiveAttendanceStatus = 'joined' | 'present' | 'left_early' | 'absent' | 'not_joined'
export type LiveAttendanceRow = {
  id: string
  enrollment_id: string
  student_id: string
  student: string
  student_email: string
  status: LiveAttendanceStatus
  joined_at: string | null
  left_at: string | null
  duration_seconds: number
  /** How many times they joined. A short loss of connection does not count as leaving. */
  stays: number
}
export type AttendanceStay = { id: string; joined_at: string; left_at: string | null; duration_seconds: number }
export type CourseAttendanceRow = {
  id: string
  student: string
  student_email: string
  present: number
  left_early: number
  missed: number
  duration_seconds: number
  last_joined_at: string | null
}
export type MyLiveClass = {
  id: string
  course: string
  course_title: string
  subject: string
  subject_title: string
  lesson: string
  lesson_title: string
  topic: string | null
  topic_title: string
  title: string
  description: string
  scheduled_at: string
  duration_minutes: number
  status: LiveClassStatus
  host_name: string
  started_at: string | null
  ended_at: string | null
  can_attend: boolean
  is_locked: boolean
  lock_reason: string
  can_join: boolean
  room_name: string
  recording: Material | null
  attendance: { status: LiveAttendanceStatus; joined_at: string; left_at: string | null; duration_seconds: number } | null
}
export type AppNotification = {
  id: string
  kind: 'live_class' | 'assignment' | 'exam' | 'payment' | 'certificate' | 'lead' | 'general'
  title: string
  body: string
  link: string
  scheduled_at: string | null
  live_class_id: string | null
  read_at: string | null
  created_at: string
}
export type NotificationPage = Page<AppNotification> & { unread_count: number }

// --- CRM
export type CallStatus = 'connected' | 'no_answer' | 'busy' | 'switched_off' | 'call_back' | 'wrong_number'
export type StageKind = 'open' | 'won' | 'lost'
/** `leads` is 0 for people who do not manage the CRM. */
export type LeadStage = { id: string; name: string; kind: StageKind; leads: number }
export type LeadAgent = { id: string; name: string; role: string }

export type Lead = {
  id: string
  name: string
  phone: string
  email: string
  source: string
  course: string
  course_id: string | null
  stage: string
  stage_id: string
  stage_kind: StageKind
  assigned_to: string
  assigned_to_id: string | null
  next_follow_up_at: string | null
  /** False when only the day matters. */
  follow_up_has_time: boolean
  last_call_status: CallStatus | ''
  last_call_at: string | null
  lost_reason: string
  student_id: string | null
  created_at: string
  closed_at: string | null
  /** The latest WhatsApp message, either way. */
  wa_last_at: string | null
  wa_unread: boolean
  /** Until then anything may be written on WhatsApp. Null: only a template. */
  whatsapp_open_until: string | null
  /** Only in the list of chats. */
  last_message: string
}

/** The academy's own WhatsApp number. `setup` only for those who may change it. */
export type WhatsApp = {
  connected: boolean
  number?: string
  name?: string
  problem?: string
  setup?: {
    waba_id: string
    phone_number_id: string
    assign_to: string | null
    assign_to_name: string
    callback_url: string
    verify_token: string
    templates_synced_at: string | null
  }
}

export type WhatsAppTemplate = {
  id: string
  name: string
  language: string
  category: string
  status: string
  header: string
  body: string
  footer: string
  variables: { where: 'header' | 'body'; name: string }[]
  /** Why it cannot be sent from here, when that is so. */
  blocked: string
}

export type WhatsAppMessage = {
  id: string
  is_ours: boolean
  text: string
  template_name: string
  status: 'received' | 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed'
  error: string
  by: string
  created_at: string
}

export type LeadActivity = {
  id: string
  kind: 'created' | 'enquiry' | 'call' | 'note' | 'stage' | 'assigned' | 'follow_up' | 'converted'
  text: string
  direction: 'outgoing' | 'incoming' | ''
  call_status: CallStatus | ''
  duration_minutes: number | null
  by: string
  created_at: string
}

export type FollowUpStatus = 'planned' | 'done' | 'moved' | 'cancelled'
type FollowUpTime = { status: FollowUpStatus; due_at: string; /** False when only the day matters. */ has_time: boolean; days_late: number }
/** An entry in a lead's history, with the follow-up it planned and the one it ended. */
export type LeadHistory = LeadActivity & { planned: FollowUpTime | null; ended: FollowUpTime | null }
export type LeadFollowUp = FollowUpTime & {
  id: string
  planned_by: string
  planned_at: string | null
  note: string
  /** What ended it: a call, a message, or a change. */
  ended: LeadActivity | null
}
type InTouch = { calls: number; connected: number; follow_ups: number; late: number }
export type LeadOverview = InTouch & { last_at: string | null; people: (InTouch & { name: string; last_at: string })[]; next: LeadFollowUp | null }

export type LeadCall = LeadActivity & { lead: string; lead_id: string; phone: string }

export type LeadIntegration = {
  id: string
  name: string
  source: string
  assign_to: string | null
  assign_to_name: string
  is_active: boolean
  received: number
  last_received_at: string | null
  /** Empty for a Facebook Page. */
  path: string
  page_id: string
  problem: string
}

export type CrmDashboard = {
  numbers: Record<'open' | 'new_today' | 'unassigned' | 'overdue' | 'today' | 'calls_today' | 'joined_30_days', number>
  stages: LeadStage[]
  sources: { source: string; name: string; leads: number }[]
}

/** One line of the leaderboard. */
export type Performer = LeadAgent & { rank: number; calls: number; connected: number; follow_ups: number; joined: number; lost: number; conversion: number | null }
export type PerformanceStep = { start: string; calls: number; connected: number; joined: number }
/** What was done between two days, by one person or by everyone. Rates are empty when there is nothing to divide. */
export type Performance = {
  from: string
  to: string
  numbers: Record<'calls' | 'connected' | 'minutes' | 'follow_ups' | 'late' | 'new_leads' | 'joined' | 'lost' | 'joined_with_nobody', number> & Record<'connected_percent' | 'conversion', number | null>
  call_statuses: { status: CallStatus; name: string; calls: number }[]
  unit: 'day' | 'week' | 'month'
  trend: PerformanceStep[]
}
export type Ranking = 'joined' | 'conversion' | 'calls' | 'connected' | 'follow_ups'
/** `ranks` is empty where nothing was done. */
export type EmployeePerformance = Performance & LeadAgent & { stages: LeadStage[]; people: number; ranks: Record<Ranking, number | null> }
/** A follow-up that was done, in a list of many leads. */
export type FinishedFollowUp = LeadFollowUp & { lead: string; lead_id: string; phone: string }
