import { useEffect, useState } from 'react'
import type { RoomState } from '../../lib/rtc/room'
import { elapsed } from './arrange'

/** Time since the class started, by the server's clock. */
export function ClassTimer({ timer }: { timer: NonNullable<RoomState['timer']> }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [])
  const isOver = now - timer.startedAt > timer.minutes * 60_000
  return (
    <span role="timer" aria-label="Class time" className={`tabular-nums ${isOver ? 'font-semibold text-warn-bg' : 'text-white/85'}`}>
      {elapsed(now - timer.startedAt)} <span className="max-sm:hidden">of {timer.minutes} min</span>
    </span>
  )
}
