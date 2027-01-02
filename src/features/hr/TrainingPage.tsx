import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { DataList, type Column } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Badge, Crumb, Details, Loaded, PageHead } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { day } from './options'
import { Actions, AddButton, Press, useAsk } from './parts'
import { People, usePeople } from './People'
import { NAME, SetUp } from './SetUp'
import type { Trainee, Training } from './types'

const days = (t: { first: string; last: string }) => (t.first === t.last ? day(t.first) : `${day(t.first)} to ${day(t.last)}`)
const STATUS = { planned: 'Planned', attended: 'Attended', completed: 'Completed', absent: 'Did not come' }
const TraineeStatus = ({ of: t }: { of: Trainee }) => <Badge value={{ planned: 'scheduled', attended: 'present', completed: 'completed', absent: 'absent' }[t.status]}>{STATUS[t.status]}</Badge>

export default function TrainingPage() {
  return (
    <>
      <PageHead title="Training" note="Programmes for your staff and trainers, who took part, and their certificates." />
      <SetUp<Training>
        url="/hr/trainings/" one="training" start={{}} empty="No training yet."
        kpis={[{ show: 'upcoming', label: 'Coming up', icon: 'next' }, { show: 'now', label: 'Going on', icon: 'clock', tone: 'ok' }, { show: 'over', label: 'Over', icon: 'check' }]}
        search="Search name or trainer"
        columns={[
          { head: 'When', sort: 'first', cell: days },
          { head: 'Given by', cell: (t) => t.given_by || '–' },
          { head: 'Completed', right: true, cell: (t) => <Link to={`/hr/training/${t.id}`} className="link">{t.completed} of {t.people} people</Link> },
        ]}
        fields={[
          NAME,
          { name: 'first', label: 'First day', type: 'date', required: true },
          { name: 'last', label: 'Last day', type: 'date', required: true },
          { name: 'given_by', label: 'Given by' },
          { name: 'place', label: 'Where', help: 'A room, or a link.' },
          { name: 'about', label: 'About it', type: 'textarea' },
        ]}
      />
    </>
  )
}

export function TrainingDetail() {
  const { id } = useParams()
  const [adding, setAdding] = useState(false)
  const [ask, asked] = useAsk()
  const people = usePeople()
  const close = () => {
    setAdding(false)
    people.clear()
  }
  return (
    <Loaded query={useApi<Training>(`/hr/trainings/${id}/`)}>
      {(t) => (
        <>
          <Crumb to="/hr/training">Training</Crumb>
          <PageHead title={t.name} note={days(t)}><AddButton onClick={() => setAdding(true)}>Add people</AddButton></PageHead>
          <div className="card mb-6"><Details items={[['Given by', t.given_by], ['Where', t.place], ['About it', t.about]]} /></div>
          <DataList<Trainee>
            url="/hr/trainees/"
            fixed={{ training: t.id }}
            search="Search name"
            columns={[
              { head: 'Employee', cell: (r) => <span className="font-medium">{r.employee}</span> },
              { head: 'Status', cell: (r) => <TraineeStatus of={r} /> },
              { head: 'Score', right: true, cell: (r) => (r.score === null ? '–' : `${r.score}%`) },
              {
                head: 'Actions',
                right: true,
                cell: (r) => (
                  <Actions>
                    <Press
                      about={r.employee}
                      onClick={() =>
                        ask({
                          title: r.employee, submit: 'Save', url: `/hr/trainees/${r.id}/`, how: 'patch', done: 'Saved', values: { status: r.status, score: r.score ?? '' },
                          fields: [{ name: 'status', label: 'How it went', type: 'select', required: true, options: Object.entries(STATUS).map(([value, label]) => ({ value, label })), help: 'Completed gives them a certificate.' }, { name: 'score', label: 'Test score (%)', type: 'number', min: 0, step: '1' }],
                          body: (d) => ({ ...d, score: d.score === '' ? null : d.score }),
                        })
                      }
                    >
                      Mark
                    </Press>
                    <Press bad about={r.employee} onClick={() => ask({ title: 'Take them out?', submit: 'Remove', danger: true, url: `/hr/trainees/${r.id}/`, how: 'delete', done: 'Removed', about: <p>{r.employee}</p> })}>Remove</Press>
                  </Actions>
                ),
              },
            ]}
            empty="Nobody yet."
          />
          {asked}
          {adding && (
            <FormModal title="Add people" submit="Add and tell them" fields={[]} onClose={close} onSubmit={async () => { await api.post(`/hr/trainings/${t.id}/people/`, { employees: people.need() }); close(); await saved('People added') }}>
              <People of={people} />
            </FormModal>
          )}
        </>
      )}
    </Loaded>
  )
}

const mine: Column<Trainee>[] = [
  { head: 'Training', cell: (t) => <><p className="font-medium">{t.training}</p><p className="text-xs text-ink-2">{[t.given_by, t.place].filter(Boolean).join(', ')}</p></> },
  { head: 'When', cell: days },
  { head: 'Status', cell: (t) => <><TraineeStatus of={t} />{t.score !== null && <p className="mt-1 text-xs text-ink-2">{t.score}%</p>}</> },
  { head: 'Certificate', right: true, cell: (t) => t.status === 'completed' && <Link to={`/my-hr/trainings/${t.id}`} className="link">Open</Link> },
]
export const MyTrainings = () => (
  <>
    <PageHead title="My training" note="Keep certificates from elsewhere under My documents: give them to HR." />
    <DataList<Trainee> url="/my-hr/trainings/" columns={mine} empty="No training yet." />
  </>
)

export function TrainingCertificate() {
  const { id } = useParams()
  return (
    <Loaded query={useApi<Trainee>(`/my-hr/trainings/${id}/`)}>
      {(t) => (
        <>
          <div>
            <Crumb to="/my-hr/trainings">My training</Crumb>
            <PageHead title="Certificate"><button type="button" className="btn-main" onClick={() => window.print()}>Print or save as PDF</button></PageHead>
          </div>
          <article className="paper card max-w-4xl space-y-6 py-12 text-center sm:p-14">
            <p className="font-display text-xl font-semibold">{t.academy}</p>
            <h2 className="text-3xl">Certificate of completion</h2>
            <p className="text-ink-2">This certifies that</p>
            <p className="font-display text-2xl font-semibold">{t.employee}</p>
            <p className="text-ink-2">has completed the training</p>
            <p className="text-xl font-medium">{t.training}</p>
            <p>{days(t)}{t.given_by && `, given by ${t.given_by}`}{t.score !== null && `, with a score of ${t.score}%`}</p>
            <p className="mx-auto mt-16! w-56 border-t border-ink pt-2">Authorised signatory</p>
          </article>
        </>
      )}
    </Loaded>
  )
}
