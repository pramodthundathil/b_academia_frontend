import { useState } from 'react'
import type { Field } from '../../components/Form'
import { FormModal } from '../../components/Form'
import { saved } from '../../components/toast'
import { Loaded, Modal } from '../../components/ui'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { Page } from '../../lib/types'
import { todayBox } from './options'
import type { Component, Employee, Salary } from './types'

type Line = Pick<Component, 'id' | 'name' | 'kind'>

/** One box for each part of the pay. What is left empty is not paid. */
export function SalaryForm({ employee, now, onClose }: { employee: Employee; now?: Salary; onClose: () => void }) {
  // 40 is the most that one salary can have.
  const query = useApi<Page<Component>>('/hr/pay-components/?active=1&page_size=40')
  const [gross, setGross] = useState(Number(now?.gross ?? 0))
  if (!query.data) return <Modal title="Salary" onClose={onClose}><Loaded query={query}>{() => null}</Loaded></Modal>
  const active: Line[] = query.data.results
  // A part no longer in use stays for those who have it, until it is emptied.
  const old = (now?.lines ?? []).filter((l) => !active.some((c) => c.id === l.component)).map((l) => ({ id: l.component, name: l.name, kind: l.kind }))
  const lines = [...active, ...old].sort((a, b) => Number(a.kind === 'deduction') - Number(b.kind === 'deduction'))
  const amounts = Object.fromEntries(now?.lines.map((l) => [l.component, l.amount]) ?? [])
  const first = `${todayBox().slice(0, 7)}-01`
  return (
    <FormModal<Record<string, string>>
      title={`Salary of ${employee.name}`}
      submit="Save salary"
      onClose={onClose}
      values={{ ...amounts, starts_on: now ? first : employee.joined_on > first ? employee.joined_on : first }}
      onValues={(v) => setGross(lines.reduce((sum, l) => sum + (l.kind === 'earning' ? Number(v[l.id]) || 0 : 0), 0))}
      fields={[
        { name: 'starts_on', label: 'From the month of', type: 'date', required: true, help: 'It holds for that whole month and after.' },
        ...lines.map((l): Field => ({ name: l.id, label: l.kind === 'deduction' ? `${l.name}, taken off` : l.name, type: 'number', step: '0.01', min: 0 })),
        ...(now ? [{ name: 'counts_from', label: 'Counts from an earlier month', type: 'date' as const, help: 'For a late raise. What the paid months fell short is added to the first new salary as arrears.' }] : []),
        { name: 'note', label: 'Note', help: 'For example: yearly raise.' },
      ]}
      onSubmit={async ({ starts_on, note, counts_from, ...rest }) => {
        await api.post(`/hr/employees/${employee.id}/salaries/`, { starts_on, note, counts_from: counts_from || null, lines: lines.filter((l) => Number(rest[l.id])).map((l) => ({ component: l.id, amount: rest[l.id] })) })
        onClose()
        await saved('Salary saved')
      }}
    >
      <p>
        Gross each month: <b className="tabular-nums">{money(gross)}</b>
        <span className="block text-ink-2">Amounts are for a full month. PF and ESI are worked out by payroll.</span>
      </p>
    </FormModal>
  )
}
