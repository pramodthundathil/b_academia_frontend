import { useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Icon } from '../../components/icons'
import { Picker } from '../../components/Picker'
import { saved } from '../../components/toast'
import { Crumb, Loaded, PageHead } from '../../components/ui'
import { api, ApiError, messageOf } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { todayBox } from '../hr/options'
import type { Draft } from './lines'
import { another, isEmpty, paise, problemOf, sums } from './lines'
import { ledgerChoice, LEDGERS, MONEY_LEDGERS, TYPES } from './parts'
import type { Voucher, VoucherType } from './types'

export default function NewVoucher() {
  const [params] = useSearchParams()
  const type = TYPES.find((t) => t.value === params.get('type'))?.value
  const debit = params.get('debit')
  return <VoucherForm key={type} type={type} start={debit ? { debit, name: params.get('name') ?? '', amount: params.get('amount') ?? '', note: params.get('note') ?? '' } : undefined} />
}
export function EditVoucher() {
  const { id } = useParams()
  return <Loaded query={useApi<Voucher>(`/accounts/vouchers/${id}/`)}>{(v) => <VoucherForm key={v.id} old={v} />}</Loaded>
}

const START: Draft[] = [0, 1].map((key) => ({ key, ledger: '', shown: '', debit: '', credit: '', detail: '' }))

/** Made for typing: Tab goes from box to box, and Enter in an amount goes to the next line, or makes one. */
function VoucherForm({ old, type, start }: { old?: Voucher; type?: VoucherType; /** What another page filled in already. */ start?: { debit: string; name: string; amount: string; note: string } }) {
  const go = useNavigate()
  const [id, setId] = useState(old?.id)
  const [once] = useState(() => globalThis.crypto?.randomUUID?.())
  const [head, setHead] = useState({ type: old?.type ?? type ?? 'payment', day: old?.day ?? todayBox(), note: old?.note ?? start?.note ?? '', reference: old?.reference ?? '' })
  const [lines, setLines] = useState<Draft[]>(() => old?.lines.map((l, key) => ({ key, ledger: l.ledger, shown: l.name, debit: Number(l.debit) ? l.debit : '', credit: Number(l.credit) ? l.credit : '', detail: l.detail })) ?? (start ? [{ ...START[0], ledger: start.debit, shown: start.name, debit: start.amount }, { ...START[1], credit: start.amount }] : START))
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const table = useRef<HTMLDivElement>(null)
  const { debit, credit } = sums(lines)
  const change = (key: number, what: Partial<Draft>) => setLines((now) => now.map((l) => (l.key === key ? { ...l, ...what } : l)))
  const focusLine = (n: number) => setTimeout(() => table.current?.querySelector<HTMLInputElement>(`#ledger-${n}`)?.focus())
  const next = (n: number) => {
    if (n + 1 < lines.length) {
      const after = lines[n + 1]
      // The other side of a simple voucher is known already.
      if (!paise(after.debit) && !paise(after.credit)) {
        const { debit, credit } = another(lines)
        change(after.key, { debit, credit })
      }
      return focusLine(after.key)
    }
    const added = another(lines)
    setLines([...lines, added])
    focusLine(added.key)
  }
  const save = async (send: boolean) => {
    const wrong = !head.note.trim() ? 'Write what it is for.' : !head.day ? 'Choose the date.' : problemOf(lines, send)
    setProblem(wrong)
    if (wrong) return
    setBusy(true)
    const body = { ...head, lines: lines.filter((l) => !isEmpty(l)).map(({ ledger, debit, credit, detail }) => ({ ledger, debit: debit || '0', credit: credit || '0', detail })) }
    try {
      const now = id ? await api.patch<Voucher>(`/accounts/vouchers/${id}/`, body) : await api.post<Voucher>('/accounts/vouchers/', { ...body, once })
      setId(now.id) // when sending is refused, the next try changes this one
      if (send) await api.post(`/accounts/vouchers/${now.id}/submit/`)
      await go(`/accounts/vouchers/${now.id}`)
      await saved(send ? 'Sent for approval' : 'Draft saved')
    } catch (error) {
      setProblem(error instanceof ApiError && error.code === 'validation_error' ? 'Check the date, the note and the amounts.' : messageOf(error))
      setBusy(false)
    }
  }
  const kind = TYPES.find((t) => t.value === head.type)!
  return (
    <>
      <Crumb to={id ? `/accounts/vouchers/${id}` : '/accounts/vouchers'}>{id ? 'Voucher' : 'Vouchers'}</Crumb>
      <PageHead title={old ? 'Change voucher' : 'New voucher'} note="It is posted only after it is approved. You can add the bill once it is saved as a draft." />
      <form className="card space-y-6 p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); void save(true) }}>
        <fieldset>
          <legend className="mb-1.5 font-medium">Kind</legend>
          <div className="pills w-fit max-w-full">
            {TYPES.map((t) => <button key={t.value} type="button" aria-pressed={head.type === t.value} aria-current={head.type === t.value ? 'true' : undefined} className="pill" onClick={() => setHead({ ...head, type: t.value })}>{t.label}</button>)}
          </div>
          <p className="mt-2 text-ink-2">{kind.note}</p>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-[auto_1fr_1fr]">
          <label className="block"><span className="mb-1.5 block font-medium">Date</span><input type="date" required className="input" max={todayBox()} value={head.day} onChange={(e) => setHead({ ...head, day: e.target.value })} /></label>
          <label className="block"><span className="mb-1.5 block font-medium">What it is for</span><input className="input" required maxLength={300} value={head.note} onChange={(e) => setHead({ ...head, note: e.target.value })} /></label>
          <label className="block"><span className="mb-1.5 block font-medium">Reference <span className="font-normal text-ink-2">(optional)</span></span><input className="input" maxLength={120} placeholder="Bill or UTR number" value={head.reference} onChange={(e) => setHead({ ...head, reference: e.target.value })} /></label>
        </div>
        <div ref={table} role="group" aria-label="Lines" className="space-y-3">
          <div aria-hidden className="hidden gap-3 text-xs text-ink-2 md:grid md:grid-cols-[2fr_1fr_1fr_1.5fr_auto]"><span>Ledger</span><span className="text-right">Debit</span><span className="text-right">Credit</span><span>Detail</span><span className="w-9" /></div>
          {lines.map((l, n) => (
            <div key={l.key} role="group" aria-label={`Line ${n + 1}`} className="grid grid-cols-2 items-start gap-3 max-md:rounded-xl max-md:border max-md:border-line max-md:p-3 md:grid-cols-[2fr_1fr_1fr_1.5fr_auto]">
              <div className="col-span-2 md:col-span-1">
                <label htmlFor={`ledger-${l.key}`} className="sr-only">Ledger of line {n + 1}</label>
                <Picker key={head.type === 'contra' ? 'money' : 'all'} id={`ledger-${l.key}`} source={head.type === 'contra' ? MONEY_LEDGERS : LEDGERS} option={ledgerChoice} value={l.ledger} shown={l.shown} onChange={(ledger, row) => change(l.key, { ledger, shown: (row as { name: string } | undefined)?.name ?? '' })} />
              </div>
              {(['debit', 'credit'] as const).map((which) => (
                <label key={which} className="block">
                  <span className="mb-1 block text-xs text-ink-2 capitalize md:sr-only">{which}<span className="sr-only"> of line {n + 1}</span></span>
                  <input
                    type="number" min={0} step="0.01" inputMode="decimal" className="input text-right tabular-nums" value={l[which]}
                    onChange={(e) => change(l.key, { debit: '', credit: '', [which]: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); next(n) } }}
                  />
                </label>
              ))}
              <label className="max-md:col-span-2"><span className="sr-only">Detail of line {n + 1}</span><input className="input" maxLength={160} placeholder="Detail (optional)" value={l.detail} onChange={(e) => change(l.key, { detail: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); next(n) } }} /></label>
              <button type="button" aria-label={`Remove line ${n + 1}`} className="btn-icon max-md:col-span-2 max-md:justify-self-end" disabled={lines.length < 2} onClick={() => setLines(lines.filter((x) => x.key !== l.key))}><Icon name="close" /></button>
            </div>
          ))}
          <button type="button" className="btn-plain" onClick={() => next(lines.length - 1)}><Icon name="plus" /> Add a line</button>
        </div>
        <dl aria-live="polite" className="flex flex-wrap justify-end gap-x-8 gap-y-2 border-t border-line pt-4 tabular-nums">
          <div><dt className="text-xs text-ink-2">Debit</dt><dd className="font-semibold">{money(debit / 100)}</dd></div>
          <div><dt className="text-xs text-ink-2">Credit</dt><dd className="font-semibold">{money(credit / 100)}</dd></div>
          <div><dt className="text-xs text-ink-2">Difference</dt><dd className={`font-semibold ${debit === credit ? 'text-ok' : 'text-bad'}`}>{debit === credit ? 'None' : money(Math.abs(debit - credit) / 100)}</dd></div>
        </dl>
        {problem && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-bad">{problem}</p>}
        <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-1">
          <button type="button" className="btn-plain" disabled={busy} onClick={() => void save(false)}>Save as draft</button>
          <button type="submit" className="btn-main" disabled={busy}>{busy ? 'Please wait…' : 'Send for approval'}</button>
        </div>
      </form>
    </>
  )
}
