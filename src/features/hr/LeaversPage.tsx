import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { DataList } from '../../components/DataList'
import { FormModal } from '../../components/Form'
import { act, saved } from '../../components/toast'
import { Badge, Crumb, Empty, Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { day, payFields, todayBox } from './options'
import { Actions, PayoutActions, PayoutNote, Press, useAsk } from './parts'
import { TaskList } from './TaskList'
import type { Leaver, LeaverFull } from './types'

const Settled = ({ of }: { of: Leaver['settlement'] }) => <Badge value={of === 'paid' ? 'paid' : of ? 'draft' : 'pending'}>{of === 'paid' ? 'Settled' : of ? 'Worked out' : 'Not started'}</Badge>

export default function LeaversPage() {
  return (
    <>
      <PageHead title="Leaving" note="Full and final settlement of those who leave. Record someone’s last day on their own page." />
      <DataList<Leaver>
        url="/hr/leavers/"
        search="Search name or number"
        kpis={[{ show: 'open', label: 'To be settled', icon: 'clock', tone: 'warn' }, { show: 'settled', label: 'Settled', icon: 'check', tone: 'ok' }]}
        columns={[
          { head: 'Employee', sort: 'name', cell: (e) => <><Link to={`/hr/leaving/${e.id}`} className="link">{e.name}</Link><p className="text-xs text-ink-2">{e.code}</p></> },
          { head: 'Last day', sort: 'left', cell: (e) => <><p>{day(e.left_on)}</p><p className="text-xs text-ink-2">{e.exit_label}</p></> },
          { head: 'Still to do', right: true, cell: (e) => e.tasks_left || '–' },
          { head: 'Settlement', cell: (e) => <><Settled of={e.settlement} /><PayoutNote of={e.payout} /></> },
        ]}
        empty="Nobody has left."
      />
    </>
  )
}

export function LeaverPage() {
  const { id } = useParams()
  const url = `/hr/leavers/${id}`
  const [adding, setAdding] = useState(false)
  const [ask, asked] = useAsk()
  return (
    <Loaded query={useApi<LeaverFull>(`${url}/`)}>
      {(e) => {
        const s = e.found
        const isSent = e.payout?.status === 'waiting' || e.payout?.status === 'approved'
        const isOpen = s && !s.paid_on
        const net = Number(s?.net ?? 0)
        return (
          <>
            <Crumb to="/hr/leaving">Leaving</Crumb>
            <PageHead title={<span className="flex flex-wrap items-center gap-4">{e.name} <Settled of={e.settlement} /></span>} note={`Last day ${day(e.left_on)}, ${e.exit_label.toLowerCase()}`}>
              {!s?.paid_on && !isSent && <button type="button" className={s ? 'btn-plain' : 'btn-main'} onClick={() => act(() => api.post(`${url}/start/`), 'Worked out')}>{s ? 'Work out again' : 'Work out the settlement'}</button>}
              {isOpen && !isSent && s.lines.length > 0 && (
                <button
                  type="button"
                  className="btn-main"
                  onClick={() =>
                    net > 0
                      ? ask({ title: 'Send to Accounts?', submit: 'Send to Accounts', url: `${url}/send/`, done: 'Sent to Accounts', about: <p>Accounts approves {money(net)} for {e.name} and pays it. The lines cannot change while it is with them.</p> })
                      : ask({
                          title: 'Close the settlement', submit: 'Close it', url: `${url}/pay/`, done: 'Settlement closed', values: { paid_on: todayBox() }, fields: [...payFields, { name: 'note', label: 'Note' }],
                          about: <p>{net ? `They owe ${money(-net)}. Close it once they have paid.` : 'Nothing is left to pay either way.'} It cannot be changed after.</p>,
                        })
                  }
                >
                  {net > 0 ? 'Send to Accounts' : 'Close it'}
                </button>
              )}
            </PageHead>
            {isOpen && e.payout && <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-lilac/60 px-4 py-3 empty:hidden"><PayoutNote of={e.payout} />{isSent && <Actions><PayoutActions of={e.payout} name={e.name} ask={ask} /></Actions>}</div>}
            {!s?.paid_on && e.to_check.map((w) => <p key={w} className="mb-3 rounded-xl bg-warn-bg px-4 py-3">{w}</p>)}
            <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
              <Panel title="Full and final settlement" icon="wallet" action={isOpen && !isSent && <button type="button" className="link" onClick={() => setAdding(true)}>Add a line</button>}>
                {s ? (
                  <div className="p-5">
                    <dl className="space-y-3">
                      {s.lines.map((l) => (
                        <div key={l.id} className="flex justify-between gap-4">
                          <dt>{l.name} {isOpen && !isSent && l.source === 'hand' && <Press bad about={l.name} onClick={() => act(() => api.delete(`${url}/lines/${l.id}/`), 'Line removed')}>Remove</Press>}</dt>
                          <dd className="tabular-nums">{l.kind === 'deduction' && '− '}{money(l.amount)}</dd>
                        </div>
                      ))}
                      <div className="flex justify-between gap-4 border-t border-line pt-3 font-semibold">
                        <dt>{net >= 0 ? 'To pay them' : 'They owe'}</dt>
                        <dd className="tabular-nums">{money(Math.abs(net))}</dd>
                      </div>
                    </dl>
                    <p className="mt-4 text-ink-2">{s.paid_on ? `Settled on ${day(s.paid_on)}, ${[s.method_label, s.reference, s.note].filter(Boolean).join(', ')}.` : 'Their last salary is not in here: payroll pays it up to their last day.'}</p>
                  </div>
                ) : (
                  <Empty icon="wallet">Not worked out yet. It adds gratuity and leave that is paid out, and takes off loans.</Empty>
                )}
              </Panel>
              <TaskList employee={e.id} when="leaving" />
            </div>
            {asked}
            {adding && (
              <FormModal
                title="Add a line"
                submit="Add"
                onClose={() => setAdding(false)}
                values={{ kind: 'earning' }}
                fields={[
                  { name: 'kind', label: 'Kind', type: 'select', required: true, options: [{ value: 'earning', label: 'To pay them, such as notice pay' }, { value: 'deduction', label: 'To take off, such as notice not served' }] },
                  { name: 'name', label: 'What for', required: true },
                  { name: 'amount', label: 'Amount', type: 'number', step: '0.01', min: 0.01, required: true },
                ]}
                onSubmit={async (data) => {
                  await api.post(`${url}/lines/`, data)
                  setAdding(false)
                  await saved('Line added')
                }}
              />
            )}
          </>
        )
      }}
    </Loaded>
  )
}
