import type { Peer } from '../../lib/rtc/room'
import type { Person } from '../../lib/rtc/protocol'

/** "4:07", or "1:02:03" after an hour. */
export function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const two = (n: number) => String(n).padStart(2, '0')
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60]
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`
}

const GRID = 9
const STRIP = 4

export type Scene = {
  /** The teacher, large. Not while a screen is shared, and not for the teacher. */
  main: Peer | undefined
  /** This page of the small pictures. `null` is this person. */
  tiles: (Peer | null)[]
  page: number
  pages: number
  /** Whose cameras to receive, most important first. */
  looking: string[]
}

/** What goes where. Teachers come first, then this person, then whoever has a camera on. */
export function arrange(people: Peer[], me: Person | null, isSharing: boolean, wantedPage: number): Scene {
  const main = isSharing || me?.role === 'host' ? undefined : people.find((p) => p.role === 'host')
  const rest = people.filter((p) => p !== main)
  const tiles = [
    ...rest.filter((p) => p.role === 'host'),
    null,
    ...rest.filter((p) => p.role !== 'host' && p.video),
    ...rest.filter((p) => p.role !== 'host' && !p.video),
  ]
  const size = main || isSharing ? STRIP : GRID
  const pages = Math.ceil(tiles.length / size)
  const page = Math.min(wantedPage, pages - 1)
  const shown = tiles.slice(page * size, (page + 1) * size)
  return { main, tiles: shown, page, pages, looking: [main, ...shown].flatMap((p) => (p ? [p.id] : [])) }
}

/** For the list: raised hands first, then teachers, then by name. */
export function listed<T extends Person>(people: T[], search: string): T[] {
  const text = search.trim().toLowerCase()
  const rank = (p: Person) => (p.hand_raised ? 0 : p.role === 'host' ? 1 : 2)
  return people
    .filter((p) => p.name.toLowerCase().includes(text))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}
