/** Two days, both included, as 2027-01-31. */
export type Period = { from: string; to: string }

const USUAL_DAYS = 30
/** The same as crm/performance.py. */
const MOST_DAYS = 366

const stamp = (d: Date) => d.toISOString().slice(0, 10)
const plus = (day: string, n: number) => stamp(new Date(Date.parse(day) + n * 86_400_000))

export const todayIn = (timeZone: string, now = new Date()): string => now.toLocaleDateString('en-CA', { timeZone })

/** What can be chosen with one press. The first one is what a page starts with. */
export function presets(today: string): (Period & { label: string })[] {
  const month = `${today.slice(0, 8)}01`
  const before = plus(month, -1)
  return [
    { label: 'Last 30 days', from: plus(today, 1 - USUAL_DAYS), to: today },
    { label: 'Today', from: today, to: today },
    { label: 'Last 7 days', from: plus(today, -6), to: today },
    { label: 'This month', from: month, to: today },
    { label: 'Last month', from: `${before.slice(0, 8)}01`, to: before },
  ]
}

const real = (day: string) => /^2\d{3}-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day))

/** The days in the address, or the usual ones if they cannot be used. */
export function periodFrom(params: URLSearchParams, today: string): Period {
  const [usual] = presets(today)
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const fits = real(from) && real(to) && from <= to && to <= today && from > plus(to, -MOST_DAYS)
  return fits ? { from, to } : { from: usual.from, to: usual.to }
}

/** After one day was changed. The other one follows if it has to. Null while the day is still being typed. */
export function changed(old: Period, which: keyof Period, day: string, today: string): Period | null {
  if (!real(day) || day > today) return null
  const next = { ...old, [which]: day }
  const longest = plus(next.to, 1 - MOST_DAYS)
  if (which === 'from') {
    if (next.from > next.to) next.to = next.from
    else if (next.from < longest) next.to = plus(next.from, MOST_DAYS - 1)
  } else {
    if (next.to < next.from) next.from = next.to
    else if (next.from < longest) next.from = longest
  }
  return next
}

/** Days without a time: the same day for everyone, wherever they are. */
export const dayName = (day: string, year = false): string =>
  new Date(day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC', ...(year && { year: 'numeric' }) })
