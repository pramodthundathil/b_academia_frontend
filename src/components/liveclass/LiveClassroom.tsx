import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { api, ApiError } from '../../lib/api'
import type { EndReason, RoomAccess } from '../../lib/rtc/protocol'
import { Room } from '../../lib/rtc/room'
import { Refused } from '../../lib/rtc/signaling'
import type { Kind } from '../../lib/rtc/transport'
import { Icon } from '../icons'
import { VideoTile, Voice } from './VideoTile'

type Props = {
  /** Where Django gives out the ticket. */
  joinPath: string
  /** The class ended, or this person cannot enter: the page should load its state again. */
  onClosed: () => void
}

const GOODBYE: Record<EndReason, string> = {
  left: 'You left the class.',
  class_ended: 'The teacher ended this class.',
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
export function LiveClassroom({ joinPath, onClosed }: Props) {
  const [entered, setEntered] = useState(false)
  const [goodbye, setGoodbye] = useState('')

  if (entered) {
    return (
      <Inside
        joinPath={joinPath}
        onEnd={(reason, message) => {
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

function Inside({ joinPath, onEnd }: { joinPath: string; onEnd: (reason: EndReason, message?: string) => void }) {
  const [room, setRoom] = useState<Room | null>(null)
  const ended = useRef(onEnd)
  useEffect(() => {
    ended.current = onEnd
  })
  useEffect(() => {
    const visit = new Room(() => getAccess(joinPath))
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
  }, [joinPath])
  return room && <Classroom room={room} />
}

function Classroom({ room }: { room: Room }) {
  const { status, me, people, mine, busy, notice } = useSyncExternalStore(room.subscribe, room.getState)
  const isHost = me?.role === 'host'
  const sharer = people.find((p) => p.screen && p.role === 'host')
  const screen = sharer ? sharer.tracks.screen : mine.screen

  return (
    <section aria-label="Live class" className="overflow-hidden rounded-card bg-ink text-white">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 text-sm">
        <span role="status" className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${status === 'joined' ? 'bg-ok' : 'animate-pulse bg-warn'}`} />
          {status === 'joined' ? 'Live' : status === 'reconnecting' ? 'Connection lost. Reconnecting…' : 'Connecting…'}
        </span>
        <span className="text-white/75">{people.length + 1} in class</span>
      </header>

      {notice && (
        <div role="alert" className="flex items-center justify-between gap-3 bg-warn-bg px-4 py-2 text-sm text-warn">
          {notice}
          <button type="button" className="font-medium underline" onClick={() => room.dismiss()}>Close</button>
        </div>
      )}

      <div className="space-y-3 p-3">
        {screen && (
          <div className="h-[55vh]">
            <VideoTile whole name={sharer ? `${sharer.name}’s screen` : 'Your screen'} video={screen} isMuted={false} />
          </div>
        )}
        <div className={`grid gap-3 ${screen ? 'grid-cols-2 md:grid-cols-4' : people.length ? 'sm:grid-cols-2 xl:grid-cols-3' : 'mx-auto max-w-2xl'}`}>
          {people.map((p) => (
            <VideoTile
              key={p.id}
              name={p.role === 'host' ? `${p.name} (teacher)` : p.name}
              video={p.video && p.tracks.video}
              isMuted={!p.audio}
              handRaised={p.hand_raised}
              note={!p.connected ? 'Reconnecting…' : p.link === 'connecting' ? 'Connecting…' : p.video && !p.tracks.video ? 'Picture paused: weak connection' : undefined}
            >
              {isHost && p.role === 'student' && (
                <span className="flex flex-wrap justify-end gap-1">
                  {p.hand_raised && <TileButton label={`Lower ${p.name}’s hand`} onClick={() => room.lowerHand(p.id)}>Lower hand</TileButton>}
                  {p.audio_allowed ? (
                    <TileButton label={`Mute ${p.name}`} onClick={() => room.mute(p.id)}>Mute</TileButton>
                  ) : (
                    <TileButton label={`Allow ${p.name} to speak`} onClick={() => room.allow(p.id, { audio: true })}>Allow mic</TileButton>
                  )}
                  <TileButton
                    label={p.video_allowed ? `Stop ${p.name}’s camera` : `Allow ${p.name}’s camera`}
                    onClick={() => room.allow(p.id, { video: !p.video_allowed })}
                  >
                    {p.video_allowed ? 'Stop camera' : 'Allow camera'}
                  </TileButton>
                </span>
              )}
            </VideoTile>
          ))}
          <VideoTile name={me ? `${me.name} (you)` : 'You'} video={mine.video} isMuted={!mine.audio} handRaised={me?.hand_raised} mirrored />
        </div>
      </div>
      {people.map((p) => p.tracks.audio && <Voice key={p.id} track={p.tracks.audio} />)}

      <div role="toolbar" aria-label="Class controls" className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 px-3 py-3">
        <Control room={room} kind="audio" on={!!mine.audio} disabled={!!busy || me?.audio_allowed === false} icon={mine.audio ? 'sound' : 'mute'} labels={['Turn microphone on', 'Turn microphone off']} />
        <Control room={room} kind="video" on={!!mine.video} disabled={!!busy || me?.video_allowed === false} icon="video" labels={['Turn camera on', 'Turn camera off']} />
        {isHost ? (
          <Control room={room} kind="screen" on={!!mine.screen} disabled={!!busy} icon="upload" labels={['Share screen', 'Stop sharing']} />
        ) : (
          <button type="button" aria-pressed={!!me?.hand_raised} disabled={status !== 'joined'} className={me?.hand_raised ? ON : OFF} onClick={() => room.raiseHand(!me?.hand_raised)}>
            {me?.hand_raised ? 'Lower hand' : 'Raise hand'}
          </button>
        )}
        <button type="button" className="btn-bad" onClick={() => room.leave()}>
          <Icon name="out" /> Leave
        </button>
        {me && !(me.audio_allowed && me.video_allowed) && (
          <p className="w-full text-center text-xs text-white/75">
            Your teacher decides when you can use your {!me.audio_allowed && !me.video_allowed ? 'microphone and camera' : me.audio_allowed ? 'camera' : 'microphone'}. Raise your hand to ask.
          </p>
        )}
      </div>
    </section>
  )
}

const OFF = 'btn border border-white/30 text-white hover:bg-white/10 focus-visible:outline-white'
const ON = 'btn bg-white text-ink hover:bg-lilac focus-visible:outline-white'

type ControlProps = { room: Room; kind: Kind; on: boolean; disabled: boolean; icon: 'sound' | 'mute' | 'video' | 'upload'; labels: [string, string] }

function Control({ room, kind, on, disabled, icon, labels }: ControlProps) {
  return (
    <button type="button" className={on ? ON : OFF} disabled={disabled} onClick={() => void room.toggle(kind, !on)}>
      <Icon name={icon} /> {labels[on ? 1 : 0]}
    </button>
  )
}

function TileButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} className="rounded-lg bg-white px-2 py-1 font-medium text-ink hover:bg-lilac" onClick={onClick}>
      {children}
    </button>
  )
}
