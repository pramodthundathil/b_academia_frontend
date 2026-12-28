import type { RoomState } from '../../lib/rtc/room'

export function ConnectionStatus({ status }: { status: RoomState['status'] }) {
  return (
    <span role="status" className="flex items-center gap-2">
      <span className={`size-2 rounded-full ${status === 'joined' ? 'bg-ok' : 'animate-pulse bg-warn'}`} />
      {status === 'joined' ? 'Live' : status === 'reconnecting' ? 'Connection lost. Reconnecting…' : 'Connecting…'}
    </span>
  )
}
