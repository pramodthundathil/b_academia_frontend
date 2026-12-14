import { useState } from 'react'
import { Link, useParams } from 'react-router'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { date, label, money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { EnrollmentDetail, SubjectAccess } from '../../lib/types'
import { paymentFields } from './EnrollForm'

const reason: Field = { name: 'reason', label: 'Reason', required: true }
const optionalReason: Field = { name: 'reason', label: 'Reason' }
type Action = 'renew' | 'extend' | 'freeze' | 'unfreeze' | 'revoke' | 'record-payment' | 'grant-access'

const ACTIONS: Record<Action, { title: string; note: string; permission: string; when: string[]; done: string }> = {
  'record-payment': {
    title: 'Record manual payment',
    note: 'Marks the pending fee as paid manually and unlocks access.',
    permission: 'enrollment.create',
    when: ['active'],
    done: 'Payment recorded and access granted',
  },
  'grant-access': {
    title: 'Grant without payment',
    note: 'Unlocks access immediately without recording a payment.',
    permission: 'enrollment.create',
    when: ['active'],
    done: 'Access granted without payment',
  },
  renew: { title: 'Renew', note: 'Records the next payment at the plan price.', permission: 'enrollment.create', when: ['active', 'expired'], done: 'Enrolment renewed' },
  extend: { title: 'Extend access', note: 'Gives extra days at no charge.', permission: 'enrollment.extend', when: ['active', 'expired'], done: 'Access extended' },
  freeze: { title: 'Freeze', note: 'Pauses access. The paused days are added back when you unfreeze.', permission: 'enrollment.extend', when: ['active'], done: 'Enrolment frozen' },
  unfreeze: { title: 'Unfreeze', note: 'Access starts again, with the paused days added.', permission: 'enrollment.extend', when: ['frozen'], done: 'Enrolment active again' },
  revoke: { title: 'Revoke', note: 'Ends access now. This cannot be undone.', permission: 'enrollment.revoke', when: ['active', 'frozen'], done: 'Enrolment revoked' },
}

export default function EnrollmentPage() {
  const { id } = useParams()
  const query = useApi<EnrollmentDetail>(`/enrollments/${id}/`)
  const can = useCan()
  const [modal, setModal] = useState<{ action: Action; subject?: SubjectAccess | null } | null>(null)
  return (
    <Loaded query={query}>
      {(e) => {
        const subjectOptions = e.subject_accesses.map((s) => ({ value: s.id, label: s.subject }))
        const pendingSubjects = e.subject_accesses.filter((s) => s.payment_status === 'pending')
        const pendingOptions = pendingSubjects.map((s) => ({ value: s.id, label: `${s.subject} (${money(s.amount, e.currency)})` }))
        const needChoice = !modal?.subject && e.access_scope === 'subjects'

        const fieldsFor = (action: Action): Field[] => {
          if (action === 'record-payment') {
            return [
              ...(needChoice && pendingOptions.length > 1
                ? [{ name: 'subject_access', label: 'Subject', type: 'select' as const, required: true, options: pendingOptions }]
                : []),
              ...paymentFields,
              optionalReason,
            ]
          }
          if (action === 'grant-access') {
            return [
              ...(needChoice && pendingOptions.length > 1
                ? [{ name: 'subject_access', label: 'Subject', type: 'select' as const, required: true, options: pendingOptions }]
                : []),
              optionalReason,
            ]
          }
          if (action === 'renew') {
            return [
              ...(e.access_scope === 'subjects' && subjectOptions.length > 1
                ? [{ name: 'subject_access', label: 'Subject', type: 'select' as const, required: true, options: subjectOptions }]
                : []),
              ...(Number(e.plan_price) ? paymentFields : []),
            ]
          }
          if (action === 'extend') return [{ name: 'days', label: 'Days to add', type: 'number', required: true, min: 1 }, reason]
          return [reason]
        }

        const headerActions = (Object.keys(ACTIONS) as Action[]).filter((a) => {
          if (!can(ACTIONS[a].permission) || !ACTIONS[a].when.includes(e.status)) return false
          if (a === 'record-payment' || a === 'grant-access') {
            return e.access_scope === 'course' && e.payment_status === 'pending'
          }
          if (a === 'renew') return e.recurring || e.status === 'expired'
          return true
        })

        return (
          <>
            <Crumb to="/enrollments">Enrolments</Crumb>
            <PageHead title={e.course} note={<Link to={`/students/${e.student_id}`} className="link">{e.student}</Link>}>
              {can('scorecard.view') && (
                <Link to={`/scorecards/${e.id}`} className="btn-plain">
                  Score card
                </Link>
              )}
              {headerActions.map((a) => (
                <button key={a} type="button" className={a === 'record-payment' ? 'btn-main' : 'btn-plain'} onClick={() => setModal({ action: a })}>
                  {ACTIONS[a].title}
                </button>
              ))}
            </PageHead>
            <div className="card mb-6">
              <Details
                items={[
                  ['Status', <Badge key="s" value={e.status} />],
                  ['Payment status', <Badge key="ps" value={e.payment_status} />],
                  ['Can open the course today', e.has_access ? 'Yes' : 'No'],
                  ['Access scope', e.access_scope === 'subjects' ? 'Specific subjects' : 'Full course'],
                  ['Plan', `${e.plan} – ${Number(e.plan_price) ? money(e.plan_price, e.currency) : 'Free'}`],
                  ['Paid until', e.recurring ? date(e.subscription_valid_until) : 'Paid once'],
                  ['Started', date(e.starts_at)],
                  ['Access until', date(e.access_expires_at)],
                ]}
              />
            </div>

            {e.subject_accesses.length > 0 && (
              <section className="card mb-6">
                <h2 className="mb-3 text-base">Subjects & access</h2>
                <ul className="divide-y divide-line">
                  {e.subject_accesses.map((sa) => (
                    <li key={sa.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="font-medium">{sa.subject}</p>
                        <p className="text-xs text-ink-2">
                          {sa.plan} – {Number(sa.amount) ? money(sa.amount, e.currency) : 'Free'}
                          {sa.granted_at && ` · Granted ${date(sa.granted_at)}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge value={sa.payment_status} />
                        {sa.payment_status === 'pending' && e.status === 'active' && can('enrollment.create') && (
                          <>
                            <button type="button" className="btn-main" onClick={() => setModal({ action: 'record-payment', subject: sa })}>
                              Mark paid
                            </button>
                            <button type="button" className="btn-plain" onClick={() => setModal({ action: 'grant-access', subject: sa })}>
                              Grant without payment
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="card">
                <h2 className="mb-3 text-base">History</h2>
                <ul className="space-y-3">
                  {e.logs.map((l) => (
                    <li key={l.id}>
                      <p>
                        <span className="font-medium">{label(l.action)}</span>
                        {(l.old_value || l.new_value) && `: ${l.old_value ? `${l.old_value} → ` : ''}${l.new_value}`}
                      </p>
                      {l.reason && <p>{l.reason}</p>}
                      <p className="text-xs text-ink-2">
                        {date(l.created_at)}
                        {l.by && ` by ${l.by}`}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
              {e.payments && (
                <section className="card">
                  <h2 className="mb-3 text-base">Payments</h2>
                  {e.payments.length === 0 && <p className="text-ink-2">No payments.</p>}
                  <ul className="space-y-3">
                    {e.payments.map((p) => (
                      <li key={p.id} className="flex justify-between gap-3">
                        <span>
                          {p.subject ? `${p.subject} · ` : ''}
                          {p.method_label}, {p.reference}
                          <span className="block text-xs text-ink-2">{date(p.paid_at)}</span>
                        </span>
                        <span className="font-medium">{money(p.amount, p.currency)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
            {modal && (
              <FormModal
                key={`${modal.action}-${modal.subject?.id ?? ''}`}
                title={modal.subject ? `${ACTIONS[modal.action].title} – ${modal.subject.subject}` : ACTIONS[modal.action].title}
                submit={ACTIONS[modal.action].title}
                danger={modal.action === 'revoke'}
                fields={fieldsFor(modal.action)}
                onClose={() => setModal(null)}
                onSubmit={async (data) => {
                  const body = modal.subject ? { ...data, subject_access: modal.subject.id } : data
                  await api.post(`/enrollments/${id}/${modal.action}/`, body)
                  setModal(null)
                  await saved(ACTIONS[modal.action].done)
                }}
              >
                <p className="text-ink-2">{ACTIONS[modal.action].note}</p>
              </FormModal>
            )}
          </>
        )
      }}
    </Loaded>
  )
}
