import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { FormModal } from '../../components/Form'
import { Bar, Ring, StateChip, StateMark } from '../../components/Progress'
import { saved } from '../../components/toast'
import { Crumb, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { LearnLesson, StudentTree } from '../../lib/types'
import { History } from '../learn/History'

/** One student in one course: lesson by lesson, and what they watched. */
export default function StudentProgressPage() {
  const { id, enrollmentId } = useParams()
  const base = `/enrollments/${enrollmentId}`
  const query = useApi<StudentTree>(`${base}/progress/`)
  const can = useCan()
  const [unlocking, setUnlocking] = useState<LearnLesson | null>(null)
  return (
    <Loaded query={query}>
      {(d) => (
        <>
          <Crumb to={`/courses/${id}?tab=students`}>{d.course}: all students</Crumb>
          <PageHead title={d.student}>
              {can('scorecard.view') && (
                <Link to={`/scorecards/${enrollmentId}`} className="btn-plain">
                  Score card
                </Link>
              )}
          </PageHead>
          <div className="mb-8 grid gap-4 lg:grid-cols-2">
            <section className="card flex items-center gap-4 lg:col-span-2">
              <Ring percent={d.percent} label="Course progress" size={84} />
              <p>
                {d.done} of {d.total} required videos and files finished.
              </p>
            </section>
            {d.subjects.map((s) => (
              <section key={s.id} className="card">
                <h2 className="mb-2 flex justify-between gap-3 text-base">
                  <span className="min-w-0 break-words">{s.title}</span> {s.percent}%
                </h2>
                <Bar percent={s.percent} label={s.title} />
                <ol className="mt-3 divide-y divide-line">
                  {s.lessons.map((l, i) => (
                    <li key={l.id} className="flex flex-wrap items-center gap-3 py-2">
                      <StateMark state={l.state} number={i + 1} small />
                      <span className="min-w-0 flex-1 break-words">
                        {l.title}{' '}
                        {l.total > 0 && (
                          <span className="text-ink-2">
                            {l.done} of {l.total}
                          </span>
                        )}
                      </span>
                      {l.state === 'locked' && can('progress.override') ? (
                        <button type="button" className="link" onClick={() => setUnlocking(l)}>
                          Unlock
                        </button>
                      ) : (
                        <StateChip state={l.state} />
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
          <h2 className="mb-3 text-lg">Watched and read</h2>
          <History url={`${base}/history/`} note={(row) => row.flagged && <span className="text-warn">Check: more time reported than had passed</span>} empty="Nothing watched or opened yet." />
          {unlocking && (
            <FormModal
              title={`Unlock ${unlocking.title}?`}
              submit="Unlock"
              fields={[{ name: 'reason', label: 'Reason', required: true, help: 'Kept in the academy’s records.' }]}
              onClose={() => setUnlocking(null)}
              onSubmit={async (data) => {
                await api.post(`/lessons/${unlocking.id}/unlock/`, { ...data, enrollment: enrollmentId })
                setUnlocking(null)
                await saved('Lesson unlocked')
              }}
            >
              <p>
                {d.student} can open it without completing {unlocking.locked_by} first.
              </p>
            </FormModal>
          )}
        </>
      )}
    </Loaded>
  )
}
