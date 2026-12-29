import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Room, RoomState } from '../../lib/rtc/room'
import { Icon } from '../icons'
import { ChatPanel } from './ChatPanel'
import { ClassTimer, EndingSoon } from './ClassTimer'
import { ConnectionStatus } from './ConnectionStatus'
import { ParticipantList } from './ParticipantList'
import { RecordingIndicator } from './RecordingIndicator'
import { VideoGrid } from './VideoGrid'
import { Voice } from './VideoTile'

export type ClassroomProps = {
  room: Room
  state: RoomState
  /** Where Django keeps this class, for this kind of person. */
  path: string
}
type Panel = 'people' | 'chat'

/** What teachers and students share: the bar on top, the pictures, the panel beside them and the controls. */
export function ClassroomFrame({ room, state, path, isHost, children }: ClassroomProps & { isHost: boolean; children: ReactNode }) {
  const { status, people, notice, chat, timer, recording } = state
  const [panel, setPanel] = useState<Panel | null>(() => (matchMedia('(min-width: 64rem)').matches ? (isHost ? 'people' : 'chat') : null))
  const [isFull, frame, toggleFull] = useFullScreen()

  // Bring the buttons into view.
  useEffect(() => {
    frame.current?.scrollIntoView({ block: 'start' }) // newer browsers return a promise, which React must not get
  }, [frame])

  // Messages from before this person came are not news.
  const newest = chat.length ? Date.parse(chat.at(-1)!.at) : 0
  const [seen, setSeen] = useState<number | null>(null)
  if (status === 'joined' && (seen === null || (panel === 'chat' && seen < newest))) setSeen(newest)
  const unread = chat.filter((m) => Date.parse(m.at) > (seen ?? newest)).length
  const hands = people.filter((p) => p.hand_raised).length

  const tab = (name: Panel, label: string, count: number, about: string) => (
    <button type="button" aria-expanded={panel === name} className={`flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 font-medium ${panel === name ? 'bg-white text-ink' : 'hover:bg-white/10'}`} onClick={() => setPanel(panel === name ? null : name)}>
      {label}
      {count > 0 && <span className="rounded-full bg-warn-bg px-1.5 text-xs font-semibold text-warn">{count}<span className="sr-only"> {about}</span></span>}
    </button>
  )

  return (
    <section ref={frame} aria-label="Live class" className={`flex flex-col overflow-hidden bg-ink text-white ${isFull ? 'fixed inset-0 z-50 h-dvh' : 'h-[calc(100dvh-10rem)] max-h-[60rem] min-h-[30rem] scroll-mt-34 rounded-card'}`}>
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/10 px-3 py-2 text-sm sm:px-4">
        <ConnectionStatus status={status} />
        {recording && <RecordingIndicator />}
        {timer && <ClassTimer timer={timer} />}
        <span className="text-white/75">{people.length + 1} in class</span>
        <span className="ml-auto flex items-center gap-1">
          {tab('people', 'People', isHost ? hands : 0, 'raised hands')}
          {tab('chat', 'Chat', unread, 'new messages')}
          <button type="button" aria-label={isFull ? 'Leave full screen' : 'Full screen'} className="btn-icon text-white hover:bg-white/10 hover:text-white" onClick={toggleFull}>
            <Icon name={isFull ? 'close' : 'full'} />
          </button>
        </span>
      </header>

      {state.isEnding && status !== 'ended' && <EndingSoon room={room} state={state} path={path} isHost={isHost} />}
      {notice && (
        <div role="alert" className="flex shrink-0 items-center justify-between gap-3 bg-warn-bg px-4 py-2 text-sm text-warn">
          {notice}
          <button type="button" className="font-medium underline" onClick={() => room.dismiss()}>Close</button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1">
        <VideoGrid room={room} state={state} />
        {panel && (
          <aside aria-label={panel === 'chat' ? 'Chat' : 'People'} className="flex w-80 shrink-0 flex-col bg-white text-ink max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-10 max-lg:shadow-pop max-sm:w-full">
            <h2 className="flex shrink-0 items-center justify-between border-b border-line py-1 pr-1 pl-4 text-base">
              {panel === 'chat' ? 'Chat' : `People (${people.length + 1})`}
              <button type="button" aria-label="Close panel" className="btn-icon" onClick={() => setPanel(null)}><Icon name="close" /></button>
            </h2>
            {panel === 'chat' ? <ChatPanel room={room} state={state} path={path} /> : <ParticipantList room={room} state={state} path={path} isHost={isHost} />}
          </aside>
        )}
      </div>
      {people.map((p) => p.tracks.audio && <Voice key={p.id} track={p.tracks.audio} />)}

      <div role="toolbar" aria-label="Class controls" className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-white/10 px-2 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </section>
  )
}

/** Fills the window, and the whole screen where the browser can. iPhones cannot. Phones start like this. */
function useFullScreen() {
  const [isFull, setFull] = useState(() => matchMedia('(max-width: 40rem), (max-height: 32rem)').matches)
  const frame = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!isFull) return
    const changed = () => !document.fullscreenElement && setFull(false)
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && setFull(false)
    document.addEventListener('fullscreenchange', changed)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      document.removeEventListener('keydown', escape)
    }
  }, [isFull])
  const toggle = () => {
    setFull(!isFull)
    if (!isFull) frame.current?.requestFullscreen?.().catch(() => {})
    else if (document.fullscreenElement) void document.exitFullscreen()
  }
  return [isFull, frame, toggle] as const
}
