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
 * How audio and video travel. `sfu.ts` is the only one. The screens know nothing about it, so it
 * can be replaced without changing them.
 */
export interface Transport {
  /** Everyone in the room now, on entering and after reconnecting. */
  sync(me: Person, people: Person[]): void
  /** Someone arrived, or their signaling connection came back. */
  add(person: Person): void
  remove(person: string): void
  /** Whose cameras are on the screen now, most important first. */
  look(people: string[]): void
  handle(message: Message): void
  setTrack(kind: Kind, track: MediaStreamTrack | null): void
  close(): void
}
