import { Link } from 'react-router'
import { DataList } from '../../components/DataList'
import { act } from '../../components/toast'
import { Empty, Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import type { Page } from '../../lib/types'
import { day } from './options'
import { Press, useAsk } from './parts'
import type { Task } from './types'

const WHEN = { joining: 'Joining', leaving: 'Leaving' }

/** What has to be done for someone who joins or leaves, to tick off. */
export function TaskList({ employee, when }: { employee: string; when: Task['when'] }) {
  const can = useCan()('staff.update')
  const [ask, asked] = useAsk()
  const query = useApi<Page<Task>>(`/hr/tasks/?employee=${employee}&when=${when}&page_size=100`)
  return (
    <Panel title={`To do for ${when}`} icon="check" action={can && <button type="button" className="link" onClick={() => ask({ title: 'Add to the list', submit: 'Add', url: '/hr/tasks/', done: 'Added', fields: [{ name: 'name', label: 'What', required: true }], body: (d) => ({ ...d, employee, when }) })}>Add<span className="sr-only"> to the list for {when}</span></button>}>
      <Loaded query={query}>
        {({ results }) =>
          results.length ? (
            <ul className="divide-y divide-line">
              {results.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <label className="flex min-w-0 items-start gap-3">
                    <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-violet" disabled={!can} checked={!!t.done_at} onChange={(e) => act(() => (e.target.checked ? api.post(`/hr/tasks/${t.id}/tick/`) : api.delete(`/hr/tasks/${t.id}/tick/`)), 'Saved')} />
                    <span className="min-w-0">
                      <span className={t.done_at ? 'text-ink-2 line-through' : ''}>{t.name}</span>
                      {t.done_at && <span className="block text-xs text-ink-2">{t.done_by}, {day(t.done_at.slice(0, 10))}</span>}
                    </span>
                  </label>
                  {can && !t.done_at && <Press bad about={t.name} onClick={() => ask({ title: 'Take this off the list?', submit: 'Remove', danger: true, url: `/hr/tasks/${t.id}/`, how: 'delete', done: 'Removed', about: <p>{t.name}</p> })}>Remove</Press>}
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon="check">Nothing on this list.</Empty>
          )
        }
      </Loaded>
      {asked}
    </Panel>
  )
}

/** Everything that is open, for everyone. */
export default function TasksPage() {
  const can = useCan()('staff.update')
  return (
    <>
      <PageHead title="To do" note="What is left to do for people who join or leave. Change the lists in HR settings." />
      <DataList<Task>
        url="/hr/tasks/"
        fixed={{ show: 'open' }}
        search="Search name or task"
        filters={[{ name: 'when', label: 'For', options: [{ value: 'joining', label: 'Joining' }, { value: 'leaving', label: 'Leaving' }] }]}
        columns={[
          { head: 'What', cell: (t) => <span className="font-medium">{t.name}</span> },
          { head: 'Employee', cell: (t) => <Link to={`/hr/employees/${t.employee_id}?tab=tasks`} className="link">{t.employee}</Link> },
          { head: 'For', cell: (t) => WHEN[t.when] },
          { head: 'Actions', right: true, cell: (t) => can && <Press about={`${t.name}, ${t.employee}`} onClick={() => act(() => api.post(`/hr/tasks/${t.id}/tick/`), 'Done')}>Mark as done</Press> },
        ]}
        empty="Nothing is left to do."
      />
    </>
  )
}
