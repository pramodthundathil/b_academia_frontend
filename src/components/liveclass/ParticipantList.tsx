import { useState } from 'react'
import { api, messageOf } from '../../lib/api'
import { useFresh } from '../../lib/query'
import type { Person } from '../../lib/rtc/protocol'
import type { Peer, Room, RoomState } from '../../lib/rtc/room'
import { Icon } from '../icons'
import { Modal } from '../ui'
import { listed } from './arrange'

type Props = { room: Room; state: RoomState; path: string; isHost: boolean }

export function ParticipantList({ room, state: { me, people }, path, isHost }: Props) {
  const [search, setSearch] = useState('')
  const [removing, setRemoving] = useState<Peer | null>(null)
  const [changes, setChanges] = useState(0)
  const everyone = me ? [me, ...people] : people
  const hasStudents = people.some((p) => p.role === 'student')

  const remove = async (p: Peer) => {
    setRemoving(null)
    try {
      await api.post(`${path}/participants/${p.member}/remove/`)
      setChanges((n) => n + 1)
    } catch (error) {
      room.tell(messageOf(error))
    }
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      {isHost && hasStudents && (
        <div className="mb-3 flex gap-2">
          <Small onClick={() => room.allowAll(false)}>Mute all</Small>
          <Small onClick={() => room.allowAll(true)}>Let all speak</Small>
        </div>
      )}
      {everyone.length > 8 && <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Find a person" placeholder="Find a person" className="input mb-3" />}
      <ul className="divide-y divide-line">
        {listed(everyone, search).map((p) => (
          <li key={p.id} className="py-2.5">
            <p className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium">{p.name}{p.id === me?.id ? ' (you)' : p.role === 'host' && ' (teacher)'}</span>
              {p.hand_raised && <span className="rounded bg-warn-bg px-1.5 text-xs font-medium text-warn">Hand up</span>}
              <State person={p} />
            </p>
            {isHost && p.role === 'student' && <Manage room={room} person={p as Peer} onRemove={() => setRemoving(p as Peer)} />}
          </li>
        ))}
      </ul>
      {isHost && <Removed key={changes} path={path} onError={(e) => room.tell(messageOf(e))} />}
      {removing && (
        <Modal title={`Remove ${removing.name}?`} onClose={() => setRemoving(null)}>
          <p>They leave the class now and cannot come back until you let them in again.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn-plain" onClick={() => setRemoving(null)}>Cancel</button>
            <button type="button" className="btn-bad" onClick={() => void remove(removing)}>Remove from class</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function State({ person: p }: { person: Person }) {
  return (
    <span className="flex shrink-0 gap-1.5 text-ink-2">
      <Icon name={p.audio ? 'sound' : 'mute'} className="size-4" />
      <Icon name={p.video ? 'video' : 'hide'} className="size-4" />
      <span className="sr-only">microphone {p.audio ? 'on' : 'off'}, camera {p.video ? 'on' : 'off'}</span>
    </span>
  )
}

function Manage({ room, person: p, onRemove }: { room: Room; person: Peer; onRemove: () => void }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {p.hand_raised && <Small label={`Lower ${p.name}’s hand`} onClick={() => room.lowerHand(p.id)}>Lower hand</Small>}
      {p.audio_allowed ? (
        <Small label={`Mute ${p.name}`} onClick={() => room.mute(p.id)}>Mute</Small>
      ) : (
        <Small label={`Allow ${p.name} to speak`} onClick={() => room.allow(p.id, { audio: true })}>Allow mic</Small>
      )}
      <Small label={p.video_allowed ? `Stop ${p.name}’s camera` : `Allow ${p.name}’s camera`} onClick={() => room.allow(p.id, { video: !p.video_allowed })}>
        {p.video_allowed ? 'Stop camera' : 'Allow camera'}
      </Small>
      {p.member && <Small label={`Remove ${p.name}`} isBad onClick={onRemove}>Remove</Small>}
    </div>
  )
}

type Gone = { count: number; results: { id: string; member: string; name: string }[] }

/** Students the teacher put out, to let them in again. */
function Removed({ path, onError }: { path: string; onError: (error: unknown) => void }) {
  const [page, setPage] = useState(1)
  const { data, refetch } = useFresh<Gone>(`${path}/participants/?removed=true&page=${page}`)
  if (!data?.count) return null
  const letBack = async (member: string) => {
    try {
      await api.post(`${path}/participants/${member}/let-back/`)
      if (data.results.length === 1 && page > 1) setPage(page - 1)
      else void refetch()
    } catch (error) {
      onError(error)
    }
  }
  return (
    <section aria-label="Removed students" className="mt-4 border-t border-line pt-3">
      <h3 className="mb-2 text-xs font-semibold text-ink-2">Removed ({data.count})</h3>
      <ul className="space-y-2">
        {data.results.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="truncate">{p.name}</span>
            <Small label={`Let ${p.name} back in`} onClick={() => void letBack(p.member)}>Let back in</Small>
          </li>
        ))}
      </ul>
      {data.count > 20 && (
        <div className="mt-2 flex gap-2">
          <Small isOff={page === 1} onClick={() => setPage(page - 1)}>Previous</Small>
          <Small isOff={page * 20 >= data.count} onClick={() => setPage(page + 1)}>Next</Small>
        </div>
      )}
    </section>
  )
}

function Small({ label, onClick, isBad, isOff, children }: { label?: string; onClick: () => void; isBad?: boolean; isOff?: boolean; children: string }) {
  return (
    <button type="button" aria-label={label} disabled={isOff} className={`min-h-8 rounded-lg border border-line bg-white px-2.5 text-xs font-medium hover:bg-canvas disabled:opacity-50 pointer-coarse:min-h-10 ${isBad ? 'text-bad' : ''}`} onClick={onClick}>
      {children}
    </button>
  )
}
