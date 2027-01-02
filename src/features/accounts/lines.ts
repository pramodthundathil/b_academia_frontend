/** The lines of a voucher while someone types them. Sums are in paise, so that they are exact. */
export type Draft = { key: number; ledger: string; shown: string; debit: string; credit: string; detail: string }

export const paise = (text: string): number => Math.round(Number(text || 0) * 100)
export const sums = (lines: Draft[]) => ({ debit: lines.reduce((n, l) => n + paise(l.debit), 0), credit: lines.reduce((n, l) => n + paise(l.credit), 0) })
export const isEmpty = (l: Draft) => !l.ledger && !l.debit && !l.credit && !l.detail
const text = (n: number) => (n / 100).toFixed(2)

/** One more line, with what is missing filled in already. */
export function another(lines: Draft[]): Draft {
  const { debit, credit } = sums(lines)
  const gap = debit - credit
  return { key: Math.max(-1, ...lines.map((l) => l.key)) + 1, ledger: '', shown: '', debit: gap < 0 ? text(-gap) : '', credit: gap > 0 ? text(gap) : '', detail: '' }
}

/** What stops these lines from being saved. Empty when nothing does. */
export function problemOf(lines: Draft[], toSend: boolean): string {
  const used = lines.filter((l) => !isEmpty(l))
  if (used.some((l) => !l.ledger)) return 'Choose a ledger for each line.'
  if (used.some((l) => !paise(l.debit) && !paise(l.credit))) return 'Fill in an amount for each line.'
  if (!toSend) return used.length ? '' : 'Fill in at least one line.'
  const { debit, credit } = sums(used)
  return used.length < 2 ? 'A voucher needs at least one debit and one credit.' : debit !== credit ? 'Debit and credit must be equal.' : ''
}

/** Quantity times price in paise, rounded as the server does. */
export const amountOf = (quantity: string, rate: string): number => Math.round((paise(quantity || '1') * paise(rate)) / 100)
/** A date some days after another, both as date boxes write them. */
export function later(from: string, days: number): string {
  const d = new Date(`${from}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export type Split = Record<'taxable' | 'cgst' | 'sgst' | 'igst', number>
/** Splits an amount in paise into its value and its GST, as `calculate` does in common/gst.py. */
export function splitOf(amount: number, rate: string | number, isSame: boolean, isInclusive: boolean): Split {
  const r = Math.round(Number(rate) * 100)
  const whole = isInclusive ? 10_000 + r : 10_000
  // The same as rounding a half up, without fractions.
  const part = (n: number) => Math.floor((2 * amount * r + n * whole) / (2 * n * whole))
  if (isSame) {
    const half = part(2)
    return { taxable: isInclusive ? amount - 2 * half : amount, cgst: half, sgst: half, igst: 0 }
  }
  const igst = part(1)
  return { taxable: isInclusive ? amount - igst : amount, cgst: 0, sgst: 0, igst }
}
/** Where the seller is, and where it is supplied. Somebody without a state is taken to be in ours. */
export function isSameState(kind: 'bill' | 'invoice', own: string, theirs: string, place: string): boolean {
  const party = theirs || own
  return kind === 'bill' ? party === (place || own) : own === (place || party)
}
/** What makes a total of whole rupees, in paise. */
export const roundingOf = (total: number): number => Math.round(total / 100) * 100 - total
