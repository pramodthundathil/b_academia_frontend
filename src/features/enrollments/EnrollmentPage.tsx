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
import type { EnrollmentDetail } from '../../lib/types'
import { paymentFields } from './EnrollForm'

const reason: Field = { name: 'reason', label: 'Reason', required: true }
type Action = 'renew' | 'extend' | 'freeze' | 'unfreeze' | 'revoke'

const ACTIONS: Record<Action, { title: string; note: string; permission: string; when: string[]; done: string }> = {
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
  const [open, setOpen] = useState<Action | null>(null)
  return (
    <Loaded query={query}>
      {(e) => {
        const fields: Record<Action, Field[]> = {
          renew: Number(e.plan_price) ? paymentFields : [],
          extend: [{ name: 'days', label: 'Days to add', type: 'number', required: true, min: 1 }, reason],
          freeze: [reason],
          unfreeze: [reason],
          revoke: [reason],
        }
        return (
          <>
            <Crumb to="/enrollments">Enrolments</Crumb>
            <PageHead title={e.course} note={<Link to={`/students/${e.student_id}`} className="link">{e.student}</Link>}>
              {can('scorecard.view') && (
                <Link to={`/scorecards/${e.id}`} className="btn-plain">
                  Score card
                </Link>
              )}
              {(Object.keys(ACTIONS) as Action[])
                .filter((a) => can(ACTIONS[a].permission) && ACTIONS[a].when.includes(e.status))
                .filter((a) => a !== 'renew' || e.recurring || e.status === 'expired')
                .map((a) => (
                  <button key={a} type="button" className="btn-plain" onClick={() => setOpen(a)}>
                    {ACTIONS[a].title}
                  </button>
                ))}
            </PageHead>
            <div className="card mb-6">
              <Details
                items={[
                  ['Status', <Badge key="s" value={e.status} />],
                  ['Can open the course today', e.has_access ? 'Yes' : 'No'],
                  ['Plan', `${e.plan} – ${Number(e.plan_price) ? money(e.plan_price) : 'Free'}`],
                  ['Paid until', e.recurring ? date(e.subscription_valid_until) : 'Paid once'],
                  ['Started', date(e.starts_at)],
                  ['Access until', date(e.access_expires_at)],
                ]}
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="card">
                <h2 className="mb-3 text-base">History</h2>
                <ul className="space-y-3">
                  {e.logs.map((l) => (
                    <li key={l.id}>
                      <p>
                        <span className="font-medium">{label(l.action)}</span>
                        {l.old_value && `: ${l.old_value} → ${l.new_value}`}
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
            {open && (
              <FormModal
                key={open}
                title={ACTIONS[open].title}
                submit={ACTIONS[open].title}
                danger={open === 'revoke'}
                fields={fields[open]}
                onClose={() => setOpen(null)}
                onSubmit={async (data) => {
                  await api.post(`/enrollments/${id}/${open}/`, data)
                  setOpen(null)
                  await saved(ACTIONS[open].done)
                }}
              >
                <p className="text-ink-2">{ACTIONS[open].note}</p>
              </FormModal>
            )}
          </>
        )
      }}
    </Loaded>
  )
}
