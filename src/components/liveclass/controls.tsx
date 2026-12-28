import type { Room, RoomState } from '../../lib/rtc/room'
import type { Kind } from '../../lib/rtc/transport'
import { Icon, type IconName } from '../icons'

export type ControlsProps = { room: Room; state: RoomState }

export const OFF = 'btn border border-white/30 text-white hover:bg-white/10 focus-visible:outline-white max-sm:px-3.5'
export const ON = 'btn bg-white text-ink hover:bg-lilac focus-visible:outline-white max-sm:px-3.5'

const KINDS: Record<Kind, { icon: [IconName, IconName]; labels: [string, string] }> = {
  audio: { icon: ['mute', 'sound'], labels: ['Turn microphone on', 'Turn microphone off'] },
  video: { icon: ['hide', 'video'], labels: ['Turn camera on', 'Turn camera off'] },
  screen: { icon: ['upload', 'upload'], labels: ['Share screen', 'Stop sharing'] },
}
const SHORT: Record<Kind, [string, string]> = { audio: ['Mic off', 'Mic on'], video: ['Camera off', 'Camera on'], screen: ['Share', 'Stop'] }

/** On small screens only the picture shows; screen readers always get the words. */
export function MediaButton({ room, state, kind }: ControlsProps & { kind: Kind }) {
  const { mine, me, busy, status } = state
  const isOn = !!mine[kind]
  const isBlocked = (kind === 'audio' && me?.audio_allowed === false) || (kind === 'video' && me?.video_allowed === false)
  const at = isOn ? 1 : 0
  return (
    <button type="button" aria-label={KINDS[kind].labels[at]} title={KINDS[kind].labels[at]} className={isOn ? ON : OFF} disabled={!!busy || isBlocked || status !== 'joined'} onClick={() => void room.toggle(kind, !isOn)}>
      <Icon name={KINDS[kind].icon[at]} /> <span className="max-md:hidden">{SHORT[kind][at]}</span>
    </button>
  )
}

export function LeaveButton({ room }: { room: Room }) {
  return (
    <button type="button" aria-label="Leave" className={OFF} onClick={() => room.leave()}>
      <Icon name="out" /> <span className="max-md:hidden">Leave</span>
    </button>
  )
}
