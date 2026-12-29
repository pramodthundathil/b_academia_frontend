import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { api, ApiError } from '../../lib/api'
import type { EndReason, RoomAccess } from '../../lib/rtc/protocol'
import { Room } from '../../lib/rtc/room'
import { Refused } from '../../lib/rtc/signaling'
import { Icon } from '../icons'
import { StudentClassroom } from './StudentClassroom'
import { TeacherClassroom, type TeacherExtras } from './TeacherClassroom'

type Props = {
  /** Where Django keeps this class: teachers and students have different addresses. */
  path: string
  /** Only for teachers. Django and the realtime service decide who really is one. */
  teacher?: TeacherExtras
  /** The class ended, or this person cannot enter: the page should load its state again. */
  onClosed: () => void
  /** For the mobile app, which has a door and a goodbye of its own. */
  inApp?: { onEnd: (reason: EndReason, message: string) => void }
}

const GOODBYE: Record<EndReason, string> = {
  left: 'You left the class.',
  class_ended: 'The teacher ended this class.',
  time_up: 'The time of this class is over.',
  elsewhere: 'You joined this class from another tab or device.',
  removed: 'You no longer have access to this class.',
  refused: 'You cannot enter this class now.',
}

async function getAccess(path: string): Promise<RoomAccess> {
  try {
    return await api.post<RoomAccess>(path)
  } catch (error) {
    // Django said no. Anything else, such as being offline, is worth trying again.
    if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429) throw new Refused(error.message)
    throw error
  }
}

/** Academia's own live room: a door, the class itself, and a goodbye. */
export function LiveClassroom({ path, teacher, onClosed, inApp }: Props) {
  const [entered, setEntered] = useState(!!inApp)
  const [goodbye, setGoodbye] = useState('')

  if (entered) {
    return (
      <Inside
        path={path}
        teacher={teacher}
        onEnd={(reason, message) => {
          if (inApp) return inApp.onEnd(reason, message ?? GOODBYE[reason])
          setEntered(false)
          setGoodbye(message ?? GOODBYE[reason])
          if (reason !== 'left' && reason !== 'elsewhere') onClosed()
        }}
      />
    )
  }
  return (
    <section className="card flex flex-wrap items-center justify-between gap-4 border-ok/40 bg-ok-bg/40">
      <div>
        <h2 className="text-lg">This class is live now</h2>
        <p role="status" className="text-sm text-ink-2">{goodbye || 'Your microphone and camera stay off until you turn them on.'}</p>
      </div>
      <button type="button" className="btn-main" onClick={() => setEntered(true)}>
        <Icon name="video" /> {goodbye ? 'Join again' : 'Join live class'}
      </button>
    </section>
  )
}

function Inside({ path, teacher, onEnd }: { path: string; teacher?: TeacherExtras; onEnd: (reason: EndReason, message?: string) => void }) {
  const [room, setRoom] = useState<Room | null>(null)
  const ended = useRef(onEnd)
  useEffect(() => {
    ended.current = onEnd
  })
  useEffect(() => {
    const visit = new Room(() => getAccess(`${path}/join/`))
    let isOpen = true
    const stop = visit.subscribe(() => {
      const end = visit.state.ended
      if (isOpen && end) ended.current(end.reason, end.message)
    })
    const leave = () => visit.leave()
    window.addEventListener('pagehide', leave)
    setRoom(visit)
    visit.join()
    return () => {
      isOpen = false
      stop()
      window.removeEventListener('pagehide', leave)
      visit.leave()
    }
  }, [path])
  useAwake()
  return room && <Classroom room={room} path={path} teacher={teacher} />
}

/** Phones must not go to sleep during a class. */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let isOver = false
    const hold = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock?.request('screen')
        if (isOver) void lock?.release()
      } catch {
        // not allowed now, such as on a low battery
      }
    }
    void hold()
    document.addEventListener('visibilitychange', hold) // the browser drops it whenever the page is hidden
    return () => {
      isOver = true
      document.removeEventListener('visibilitychange', hold)
      void lock?.release()
    }
  }, [])
}

function Classroom({ room, path, teacher }: { room: Room; path: string; teacher?: TeacherExtras }) {
  const state = useSyncExternalStore(room.subscribe, room.getState)
  return teacher ? <TeacherClassroom room={room} state={state} path={path} {...teacher} /> : <StudentClassroom room={room} state={state} path={path} />
}
