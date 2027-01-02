import type { CSSProperties } from 'react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon } from '../../components/icons'
import { act } from '../../components/toast'
import { Loaded, PageHead, Panel } from '../../components/ui'
import { api } from '../../lib/api'
import { useApi } from '../../lib/query'
import { at, hour, minutes, monthName, todayBox } from './options'
import type { CalendarDay, MyHr, Shift } from './types'

const LOOK: Record<string, { word: string; tone: string }> = {
  present: { word: 'Present', tone: 'bg-ok-bg text-ok' },
  half_day: { word: 'Half day', tone: 'bg-warn-bg text-warn' },
  absent: { word: 'Absent', tone: 'bg-bad-bg text-bad' },
  leave: { word: 'Leave', tone: 'bg-lilac text-link' },
  off: { word: 'Off', tone: 'text-ink-2' },
}
function look(d: CalendarDay) {
  if (d.leave && !d.half_leave) return { ...LOOK.leave, word: d.leave }
  if (d.status) return LOOK[d.status]
  if (d.leave) return { ...LOOK.leave, word: `${d.leave}, half` }
  if (d.holiday) return { ...LOOK.off, word: d.holiday }
  return d.is_off ? LOOK.off : null
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** A month of someone's attendance. Weeks begin on Monday; on a phone it is a list. */
export function Calendar({ url }: { url: string }) {
  const [params, setParams] = useSearchParams()
  const month = params.get('month') ?? todayBox().slice(0, 7)
  const go = (by: number) => {
    const [y, m] = month.split('-').map(Number)
    const next = new URLSearchParams(params)
    next.set('month', todayBox(new Date(y, m - 1 + by, 1)).slice(0, 7))
    setParams(next, { replace: true })
  }
  const query = useApi<CalendarDay[]>(`${url}?month=${month}-01`)
  return (
    <Panel
      title={monthName(month)}
      icon="calendar"
      action={
        <span className="flex gap-1">
          <button type="button" aria-label="Month before" className="btn-icon" onClick={() => go(-1)}><Icon name="back" /></button>
          <button type="button" aria-label="Month after" className="btn-icon" disabled={month >= todayBox().slice(0, 7)} onClick={() => go(1)}><Icon name="next" /></button>
        </span>
      }
    >
      <Loaded query={query}>
        {(days) => {
          const before = (new Date(`${days[0].day}T00:00:00Z`).getUTCDay() + 6) % 7
          const count = (s: string) => days.filter((d) => d.status === s).length
          const late = days.filter((d) => d.late > 0).length
          return (
            <div className="p-4 sm:p-5">
              <p className="mb-4 text-ink-2">{[`${count('present')} present`, `${count('half_day')} half days`, `${count('absent')} absent`, `${late} late`].join(' · ')}</p>
              <div aria-hidden className="mb-1 hidden grid-cols-7 gap-1.5 text-center text-xs text-ink-2 sm:grid">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
              <ol className="grid gap-1.5 sm:grid-cols-7">
                {days.map((d, n) => {
                  const shown = look(d)
                  return (
                    <li key={d.day} style={n ? undefined : ({ '--first': before + 1 } as CSSProperties)} className={`flex min-h-11 items-center gap-3 rounded-lg border border-line p-2 sm:min-h-20 sm:flex-col sm:items-start sm:gap-1 ${n ? '' : 'sm:[grid-column-start:var(--first)]'}`}>
                      <span className="w-14 shrink-0 font-medium tabular-nums sm:w-auto">
                        {Number(d.day.slice(8))} <span className="font-normal text-ink-2 sm:hidden">{WEEKDAYS[(before + n) % 7]}</span>
                      </span>
                      {shown && <span className={`max-w-full truncate rounded px-1.5 text-xs ${shown.tone}`}>{shown.word}</span>}
                      {d.in_at && <span className="text-xs text-ink-2">{at(d.in_at)}{d.out_at && ` to ${at(d.out_at)}`}</span>}
                      {d.late > 0 && <span className="text-xs font-medium text-warn">{minutes(d.late)} late</span>}
                    </li>
                  )
                })}
              </ol>
            </div>
          )
        }}
      </Loaded>
    </Panel>
  )
}

const where = (): Promise<string> =>
  new Promise((done, fail) => {
    if (!navigator.geolocation) return fail(new Error('This device cannot tell where it is.'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => done(`${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`),
      () => fail(new Error('Allow your location in the browser, then try again.')),
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  })

export function CheckIn({ now, shift }: { now: MyHr['check_in']; shift: Shift | null }) {
  const [busy, setBusy] = useState(false)
  const press = async (out: boolean) => {
    setBusy(true)
    await act(async () => api.post(`/my-hr/attendance/${out ? '?out=1' : ''}`, { place: now.asks_place ? await where() : '' }), out ? 'Checked out' : 'Checked in')
    setBusy(false)
  }
  return (
    <section className="card mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-base">{now.in_at ? `You came at ${at(now.in_at)}${now.out_at ? ` and left at ${at(now.out_at)}` : ''}` : 'You have not checked in today'}</h2>
        <p className="text-ink-2">{[shift && `Your hours: ${hour(shift.starts)} to ${hour(shift.ends)}.`, now.asks_place && 'Where you are is saved too.'].filter(Boolean).join(' ')}</p>
      </div>
      <div className="flex gap-2">
        {!now.in_at && <button type="button" className="btn-main" disabled={busy} onClick={() => void press(false)}>Check in</button>}
        {!now.out_at && <button type="button" className={now.in_at ? 'btn-main' : 'btn-plain'} disabled={busy} onClick={() => void press(true)}>Check out</button>}
      </div>
    </section>
  )
}

export default function MyAttendancePage() {
  const mine = useApi<MyHr>('/my-hr/').data
  return (
    <>
      <PageHead title="My attendance">
        <Link to="/my-hr/requests?new" className="btn-plain">Ask for a correction</Link>
      </PageHead>
      {mine?.check_in.is_on && <CheckIn now={mine.check_in} shift={mine.shift} />}
      <Calendar url="/my-hr/attendance/" />
    </>
  )
}
