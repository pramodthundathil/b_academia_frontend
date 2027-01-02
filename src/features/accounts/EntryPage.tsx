import { Link, useParams } from 'react-router'
import { Crumb, Details, Loaded, PageHead } from '../../components/ui'
import { money } from '../../lib/format'
import { useApi } from '../../lib/query'
import { useCan } from '../../lib/session'
import { day } from '../hr/options'
import { PrintButton } from './parts'
import type { Entry, Line } from './types'

const BILL = { bill: ['/accounts/bills/', 'Open the bill'], invoice: ['/accounts/invoices/', 'Open the invoice'] } as const

/** The lines as a journal shows them: what is debited first, what is credited a little further in. */
export function JournalLines({ lines }: { lines: Line[] }) {
  const sorted = [...lines.filter((l) => Number(l.debit)), ...lines.filter((l) => Number(l.credit))]
  return (
    <table className="w-full text-left">
      <thead className="text-xs text-ink-2"><tr><th scope="col" className="pb-1 font-medium">Particulars</th><th scope="col" className="w-24 pb-1 pl-3 text-right sm:w-36 font-medium">Debit</th><th scope="col" className="w-24 pb-1 pl-3 text-right sm:w-36 font-medium">Credit</th></tr></thead>
      <tbody className="tabular-nums">
        {sorted.map((l, n) => {
          const isCredit = !!Number(l.credit)
          return (
            <tr key={n} className="align-top">
              <td className={`py-1 ${isCredit ? 'pl-6' : ''}`}>{isCredit && <span className="text-ink-2">To </span>}{l.name}{!isCredit && <span className="text-ink-2"> Dr</span>}{l.detail && <span className="block text-xs text-ink-2">{l.detail}</span>}</td>
              <td className="py-1 pl-3 text-right whitespace-nowrap">{isCredit ? '' : money(l.debit)}</td>
              <td className="py-1 pl-3 text-right whitespace-nowrap">{isCredit ? money(l.credit) : ''}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/** One posted entry, as it is written in a journal. */
export function EntryCard({ of: e, bare }: { of: Entry; /** Without its own frame, as a row of a list. */ bare?: boolean }) {
  const opens = useCan()('books.view')
  return (
    <article aria-label={e.code} className={bare ? 'p-5' : 'card p-5'}>
      <header className="mb-3 flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
        <p>{opens ? <Link to={`/accounts/entries/${e.id}`} className="link">{e.code}</Link> : <span className="font-medium">{e.code}</span>} <span className="text-ink-2">{e.type_label}</span></p>
        <p className="text-ink-2">{day(e.date)}</p>
      </header>
      <JournalLines lines={e.lines} />
      <p className="mt-3 border-t border-line pt-3 text-ink-2">{[e.note, e.reference].filter(Boolean).join('. ')}</p>
      {e.reversed_by && <p className="mt-1 font-medium text-warn">Undone by {e.reversed_by}</p>}
    </article>
  )
}

export default function EntryPage() {
  const { id } = useParams()
  return (
    <Loaded query={useApi<Entry>(`/accounts/entries/${id}/`)}>
      {(e) => (
        <>
          <div>
            <Crumb to="/accounts/journal">Journal</Crumb>
            <PageHead title={e.code} note={`${e.type_label}, ${day(e.date)}`}>
              <PrintButton />
              {e.voucher && <Link to={`/accounts/vouchers/${e.voucher}`} className="btn-plain">Open the voucher</Link>}
              {e.bill && <Link to={`${BILL[e.bill.kind][0]}${e.bill.id}`} className="btn-plain">{BILL[e.bill.kind][1]}</Link>}
            </PageHead>
          </div>
          <article className="paper card max-w-3xl space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap justify-between gap-3"><h2 className="text-lg">{e.type_label} {e.code}</h2><p className="font-display text-lg font-semibold tabular-nums">{money(e.total)}</p></div>
            <Details items={[['Date', day(e.date)], ['Posted by', e.by], ['Reference', e.reference], ['Note', e.note], ...(e.reverses ? [['Undoes', e.reverses] as [string, string]] : []), ...(e.reversed_by ? [['Undone by', e.reversed_by] as [string, string]] : [])]} />
            <JournalLines lines={e.lines} />
          </article>
        </>
      )}
    </Loaded>
  )
}
