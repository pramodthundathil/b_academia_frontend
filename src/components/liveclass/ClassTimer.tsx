import { useState } from 'react'
import { api, messageOf } from '../../lib/api'
import type { RoomState } from '../../lib/rtc/room'
import type { ClassroomProps } from './ClassroomFrame'
import { elapsed } from './arrange'
import { useNow } from './useNow'

/** Time since the class started, by the server's clock. */
export function ClassTimer({ timer }: { timer: NonNullable<RoomState['timer']> }) {
  const now = useNow()
  return (
    <span role="timer" aria-label="Class time" className="tabular-nums text-white/85">
      {elapsed(now - timer.startedAt)} <span className="max-sm:hidden">of {Math.round((timer.endsAt - timer.startedAt) / 60_000)} min</span>
    </span>
  )
}

/** Shown after the server's warning. The server ends the class; this only counts down to it. */
export function EndingSoon({ room, state, path, isHost }: ClassroomProps & { isHost: boolean }) {
  const now = useNow()
  const [isBusy, setBusy] = useState(false)
  const { timer, extension } = state
  if (!timer) return null
  const extend = async () => {
    setBusy(true)
    try {
      await api.post(`${path}/extend/`) // the room tells everyone, and this disappears
    } catch (error) {
      room.tell(messageOf(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-bad-bg px-4 py-2 text-sm text-bad">
      <p>
        <span role="status" className="sr-only">This class ends soon.</span>
        <span role="timer" aria-label="Time left" className="font-semibold tabular-nums">This class ends in {elapsed(Math.max(0, timer.endsAt - now) + 999)}</span>
        {isHost && extension.left === 0 && ' It cannot be extended again.'}
      </p>
      {isHost && extension.left > 0 && (
        <button type="button" className="min-h-9 font-medium underline disabled:opacity-50" disabled={isBusy} onClick={() => void extend()}>
          Add {extension.minutes} minutes ({extension.left} left)
        </button>
      )}
    </div>
  )
}
