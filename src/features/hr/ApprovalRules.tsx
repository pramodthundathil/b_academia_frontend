import { useState } from 'react'
import { Icon } from '../../components/icons'
import { Picker } from '../../components/Picker'
import { saved } from '../../components/toast'
import { Loaded, Modal, Panel } from '../../components/ui'
import { api, ApiError, messageOf } from '../../lib/api'
import { namedChoice } from '../../lib/choices'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { employeeChoice } from './options'
import type { Kind, Rule, RuleStep } from './types'

const WHO: { value: RuleStep['who']; label: string }[] = [
  { value: 'manager', label: 'Their manager' },
  { value: 'head', label: 'Head of their department' },
  { value: 'role', label: 'Anyone with a role' },
  { value: 'person', label: 'One person' },
]
/** The kinds whose size can decide whether a step is needed, and how it is counted. */
const SIZE: Partial<Record<Kind, string>> = { leave: 'days', expense: '₹', loan: '₹', overtime: 'hours', voucher: '₹', pay_salary: '₹', pay_claim: '₹', pay_loan: '₹', pay_exit: '₹' }

function say(s: RuleStep, kind: Kind): string {
  const who = s.who === 'role' ? s.role_name : s.who === 'person' ? s.person_name : WHO.find((w) => w.value === s.who)!.label
  if (!s.above) return who
  return `${who}, only above ${SIZE[kind] === '₹' ? money(s.above) : `${Number(s.above)} ${SIZE[kind]}`}`
}

/** Who approves each kind of request, in what order. */
export function ApprovalRules({ url = '/hr/approval-rules/', who = 'anyone in HR who has the permission for it' }: { url?: string; /** Who decides without steps. */ who?: string }) {
  const [edit, setEdit] = useState<Rule | null>(null)
  return (
    <>
      <p className="mb-4 max-w-3xl text-ink-2">Choose who approves each kind of request, one step after another. The next person is asked only when the one before has approved. Both sides are told at every step.</p>
      <Loaded query={useApi<Rule[]>(url)}>
        {(rules) => (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {rules.map((r) => (
              <Panel key={r.kind} title={r.label} icon="check" action={<button type="button" className="link" onClick={() => setEdit(r)}>Change<span className="sr-only"> who approves: {r.label}</span></button>}>
                {r.steps.length ? (
                  <ol className="space-y-3 p-5">
                    {r.steps.map((s, n) => (
                      <li key={n} className="flex items-center gap-3">
                        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-lilac text-xs font-semibold text-link">{n + 1}</span>
                        {say(s, r.kind)}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="p-5 text-ink-2">One step: {who}.</p>
                )}
              </Panel>
            ))}
          </div>
        )}
      </Loaded>
      {edit && <Editor url={url} who={who} rule={edit} onClose={() => setEdit(null)} />}
    </>
  )
}

const EMPTY: RuleStep = { who: 'manager', role: null, role_name: '', person: null, person_name: '', above: null }

function Editor({ url, who: usual, rule, onClose }: { url: string; who: string; rule: Rule; onClose: () => void }) {
  // Each step has a key of its own, so that removing one does not mix up the boxes of the others.
  const [steps, setSteps] = useState(() => rule.steps.map((s, key) => ({ ...s, key })))
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const size = SIZE[rule.kind]
  const change = (key: number, what: Partial<RuleStep>) => setSteps((old) => old.map((s) => (s.key === key ? { ...s, ...what } : s)))
  const move = (n: number) => setSteps((old) => old.map((s, i) => (i === n - 1 ? old[n] : i === n ? old[n - 1] : s)))
  const save = async () => {
    if (steps.some((s) => (s.who === 'role' && !s.role) || (s.who === 'person' && !s.person))) return setProblem('Choose the role or person of each step.')
    setBusy(true)
    setProblem('')
    try {
      await api.put(url, { kind: rule.kind, steps: steps.map(({ who, role, person, above }) => ({ who, role: who === 'role' ? role : null, person: who === 'person' ? person : null, above: size ? above || null : null })) })
      onClose()
      await saved('Approval steps saved')
    } catch (error) {
      setProblem(error instanceof ApiError && error.code === 'validation_error' ? 'Check the amounts and who is chosen.' : messageOf(error))
      setBusy(false)
    }
  }
  return (
    <Modal title={`Who approves: ${rule.label}`} onClose={onClose}>
      <div className="space-y-4">
        {!steps.length && <p className="text-ink-2">No steps: {usual} decides.</p>}
        {steps.map((s, n) => (
          <fieldset key={s.key} className="space-y-3 rounded-xl border border-line p-4">
            <legend className="px-1 font-medium">Step {n + 1}</legend>
            <label className="block">
              <span className="mb-1.5 block font-medium">Who</span>
              <select className="input" value={s.who} onChange={(e) => change(s.key, { who: e.target.value as RuleStep['who'] })}>
                {WHO.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
              </select>
            </label>
            {s.who === 'role' && (
              <div>
                <label htmlFor={`role-${s.key}`} className="mb-1.5 block font-medium">Role</label>
                <Picker id={`role-${s.key}`} source="/roles/?for=work" option={namedChoice} value={s.role ?? ''} shown={s.role_name} onChange={(role) => change(s.key, { role })} />
              </div>
            )}
            {s.who === 'person' && (
              <div>
                <label htmlFor={`person-${s.key}`} className="mb-1.5 block font-medium">Person</label>
                <Picker id={`person-${s.key}`} source="/hr/employees/?show=working" option={employeeChoice} value={s.person ?? ''} shown={s.person_name} onChange={(person) => change(s.key, { person })} />
              </div>
            )}
            {size && (
              <label className="block">
                <span className="mb-1.5 block font-medium">Only when above ({size}) <span className="font-normal text-ink-2">(optional)</span></span>
                <input type="number" min={0} step="0.01" className="input" value={s.above ?? ''} onChange={(e) => change(s.key, { above: e.target.value })} />
              </label>
            )}
            <div className="flex justify-end gap-4">
              {n > 0 && <button type="button" className="link" onClick={() => move(n)}>Move up</button>}
              <button type="button" className="font-medium text-bad hover:underline" onClick={() => setSteps((old) => old.filter((x) => x.key !== s.key))}>Remove<span className="sr-only"> step {n + 1}</span></button>
            </div>
          </fieldset>
        ))}
        {steps.length < 6 && (
          <button type="button" className="btn-plain w-full" onClick={() => setSteps((old) => [...old, { ...EMPTY, key: Math.max(-1, ...old.map((s) => s.key)) + 1 }])}>
            <Icon name="plus" /> Add a step
          </button>
        )}
        <p className="text-ink-2">A step is skipped when there is nobody for it, such as someone without a manager. Requests already sent keep their steps.</p>
        {problem && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-bad">{problem}</p>}
        <div className="flex justify-end gap-2 max-sm:*:flex-1">
          <button type="button" className="btn-plain" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-main" disabled={busy} onClick={() => void save()}>{busy ? 'Please wait…' : 'Save steps'}</button>
        </div>
      </div>
    </Modal>
  )
}
