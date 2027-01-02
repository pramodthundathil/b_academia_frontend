import type { ReactNode } from 'react'
import { useState } from 'react'
import { Form } from '../../components/Form'
import { Icon } from '../../components/icons'
import { Picker } from '../../components/Picker'
import { saved } from '../../components/toast'
import { Loaded, Modal } from '../../components/ui'
import { api, messageOf } from '../../lib/api'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { day } from '../hr/options'
import { ledgerChoice, LEDGERS } from './parts'
import type { BankRow, BookLine, Suggested } from './types'

const paise = (value: string) => Math.round(Number(value) * 100)

/** What one row of the bank is, or several that belong together. */
export function MatchDialog({ ledger, rows, onClose }: { ledger: string; rows: BankRow[]; onClose: () => void }) {
  const can = useCan()
  const [first] = rows
  const isOne = rows.length === 1
  const total = rows.reduce((n, r) => n + paise(r.amount), 0)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [chosen, setChosen] = useState<BookLine[]>([])
  const left = total - chosen.reduce((n, x) => n + paise(x.amount), 0)
  const query = useApi<Suggested>(isOne ? `/accounts/bank-lines/${first.id}/suggest/` : null)
  const send = async (url: string, body: unknown, done: string) => {
    setBusy(true)
    setProblem('')
    try {
      await api.post(url, body)
      onClose()
      await saved(done)
    } catch (error) {
      setProblem(messageOf(error))
      setBusy(false)
    }
  }
  const join = (books: string[]) => send('/accounts/bank-matches/', { ledger, bank: rows.map((r) => r.id), books }, 'Matched')
  const pick = (key: string, text: ReactNode, name: string, about: string, onClick: () => void) => (
    <li key={key} className="flex items-center justify-between gap-4 py-2.5"><span className="min-w-0 break-words">{text}</span><button type="button" className="btn-plain shrink-0" disabled={busy} aria-label={`${name}: ${about}`} onClick={onClick}>{name}</button></li>
  )
  return (
    <Modal title={isOne ? 'What is this?' : `Match ${rows.length} rows together`} onClose={onClose}>
      <div className="space-y-6">
        <div className="rounded-xl bg-canvas p-4">
          {isOne && <p className="break-words">{first.text}</p>}
          <p className="text-ink-2">{isOne ? [day(first.day), first.reference].filter(Boolean).join(' · ') : rows.map((r) => `${day(r.day)}: ${money(r.amount)}`).join(', ')}</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{money(Math.abs(total) / 100)} {total < 0 ? 'went out' : 'came in'}</p>
        </div>
        {problem && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-bad">{problem}</p>}
        {isOne && (
          <Loaded query={query}>
            {(s) => (
              <>
                {s.lines.length > 0 && <Part title="In your books already">{s.lines.map((x) => pick(x.id, <>{x.note}<span className="block text-xs text-ink-2">{[x.code, day(x.date), x.reference].filter(Boolean).join(' · ')}</span></>, 'Match', x.code, () => void join([x.id])))}</Part>}
                {s.invoices.length > 0 && <Part title="It pays this invoice">{s.invoices.map((x) => pick(x.id, <>{x.party}<span className="block text-xs text-ink-2">{x.number}, {day(x.day)}</span></>, 'Record it', x.number, () => void send(`/accounts/bank-lines/${first.id}/receive/`, { invoice: x.id }, 'Payment recorded and matched')))}</Part>}
                {s.payouts.length > 0 && <Part title="It is this approved payment">{s.payouts.map((x) => pick(x.id, <>{x.payee}<span className="block text-xs text-ink-2">{x.about}</span></>, 'Mark as paid', x.payee, () => void send(`/accounts/bank-lines/${first.id}/pay/`, { payout: x.id }, 'Marked as paid and matched')))}</Part>}
                {!s.lines.length && !s.invoices.length && !s.payouts.length && <p className="text-ink-2">Nothing of this amount was found in your books.</p>}
              </>
            )}
          </Loaded>
        )}
        <section>
          <h3 className="font-medium">{isOne ? 'It is several entries' : 'In your books'}</h3>
          <p className="mb-2 text-ink-2">Choose entries until nothing is left.</p>
          <label htmlFor="book-line" className="sr-only">Entry in the books</label>
          <Picker
            key={chosen.length} id="book-line" value="" source={`/accounts/book-lines/?ledger=${ledger}`}
            option={(x: BookLine) => ({ value: x.id, label: `${money(x.amount)}, ${x.note}`, note: `${x.code} · ${day(x.date)}` })}
            onChange={(_, row) => { const x = row as BookLine | undefined; if (x && !chosen.some((c) => c.id === x.id)) setChosen([...chosen, x]) }}
          />
          {chosen.length > 0 && (
            <>
              <ul className="mt-2 divide-y divide-line">{chosen.map((x) => <li key={x.id} className="flex items-center justify-between gap-4 py-2"><span className="min-w-0 break-words">{x.note}<span className="block text-xs text-ink-2">{x.code}, {day(x.date)}</span></span><span className="flex items-center gap-2 tabular-nums">{money(x.amount)}<button type="button" className="btn-icon" aria-label={`Remove ${x.code}`} onClick={() => setChosen(chosen.filter((c) => c.id !== x.id))}><Icon name="close" /></button></span></li>)}</ul>
              <div className="mt-2 flex items-center justify-between gap-4"><p aria-live="polite" className={left ? 'text-warn' : 'text-ok'}>{left ? `${money(left / 100)} is left.` : 'Both sides are equal.'}</p><button type="button" className="btn-main" disabled={busy || !!left} onClick={() => void join(chosen.map((x) => x.id))}>Match</button></div>
            </>
          )}
        </section>
        {isOne && can('voucher.create') && (
          <section>
            <h3 className="font-medium">It is not in the books yet</h3>
            <p className="mb-3 text-ink-2">Such as bank charges or interest. This makes a voucher, and it is matched once the voucher is approved.</p>
            <Form<{ against: string; note: string }>
              fields={[
                { name: 'against', label: total < 0 ? 'What it was for' : 'Where it came from', type: 'picker', required: true, source: LEDGERS, option: ledgerChoice },
                { name: 'note', label: 'Note', required: true },
              ]}
              values={{ note: first.text.slice(0, 300) }}
              submit="Send for approval"
              onSubmit={async (d) => {
                await api.post(`/accounts/bank-lines/${first.id}/voucher/`, { ledger: d.against, note: d.note })
                onClose()
                await saved('Voucher sent for approval')
              }}
            />
          </section>
        )}
      </div>
    </Modal>
  )
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => <section><h3 className="font-medium">{title}</h3><ul className="divide-y divide-line">{children}</ul></section>
