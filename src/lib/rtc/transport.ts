import type { Message, Person } from './protocol'

export const KINDS = ['audio', 'video', 'screen'] as const
export type Kind = (typeof KINDS)[number]
export type Tracks = Partial<Record<Kind, MediaStreamTrack>>
export type Link = 'connecting' | 'connected'

export type TransportEvents = {
  send: (type: string, data: object) => void
  onTracks: (person: string, tracks: Tracks) => void
  onLink: (person: string, link: Link) => void
}

/**
 * How audio and video travel. The prototype connects browsers directly (`mesh.ts`). The media
 * server will be another one of these, and nothing above this line will change.
 */
export interface Transport {
  /** Everyone in the room now, on entering and after reconnecting. */
  sync(me: Person, people: Person[]): void
  /** Someone arrived, or their signaling connection came back. */
  add(person: Person): void
  remove(person: string): void
  handle(message: Message): void
  setTrack(kind: Kind, track: MediaStreamTrack | null): void
  close(): void
}
