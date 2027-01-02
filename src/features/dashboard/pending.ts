import type { IconName } from '../../components/icons'
import { useCan } from '../../lib/session'

export type PendingKind = 'requests' | 'exams' | 'assignments' | 'papers' | 'fees'
export type Pending = { kind: PendingKind; label: string; icon: IconName; url: string; fixed: Record<string, string>; permissions: string[] }

/** What can be waiting for someone. The count and the page read the same list, so they always agree. */
const ALL: Pending[] = [
  { kind: 'requests', label: 'Exam requests to approve', icon: 'clock', url: '/attempts/', fixed: { status: 'requested', ordering: 'wanted' }, permissions: ['exam.view', 'exam_request.decide'] },
  { kind: 'exams', label: 'Exams to mark', icon: 'exam', url: '/attempts/', fixed: { status: 'submitted', ordering: 'handed_in' }, permissions: ['exam.view', 'exam.grade', 'exam.results_view'] },
  { kind: 'assignments', label: 'Assignments to mark', icon: 'pencil', url: '/submissions/', fixed: { status: 'submitted', ordering: 'handed_in' }, permissions: ['assignment.view', 'assignment.grade'] },
  { kind: 'papers', label: 'Certificates and score cards to approve', icon: 'award', url: '/paper-requests/', fixed: { status: 'requested', ordering: 'added' }, permissions: ['scorecard.view', 'certificate.issue'] },
  { kind: 'fees', label: 'Fees not paid yet', icon: 'wallet', url: '/enrollments/', fixed: { show: 'unpaid', ordering: 'added' }, permissions: ['enrollment.view', 'enrollment.create'] },
]

export function usePending(): Pending[] {
  const can = useCan()
  return ALL.filter((p) => p.permissions.every(can))
}
