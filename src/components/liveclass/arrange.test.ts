import { describe, expect, it } from 'vitest'
import type { Peer } from '../../lib/rtc/room'
import { arrange, elapsed, listed } from './arrange'

const peer = (id: string, more: Partial<Peer> = {}): Peer => ({
  id, name: id, role: 'student', hand_raised: false, connected: true, audio: false, video: false, screen: false,
  audio_allowed: true, video_allowed: false, tracks: {}, link: 'connected', ...more,
})
const teacher = peer('t', { role: 'host' })
const students = (n: number) => Array.from({ length: n }, (_, i) => peer(`s${i}`))
const ids = (tiles: (Peer | null)[]) => tiles.map((p) => p?.id ?? 'me')

describe('arrange', () => {
  it('gives a student the teacher large, and the others in pages', () => {
    const scene = arrange([...students(6), teacher], peer('me'), false, 0)
    expect(scene.main).toBe(teacher)
    expect(ids(scene.tiles)).toEqual(['me', 's0', 's1', 's2'])
    expect(scene.pages).toBe(2)
    expect(scene.looking).toEqual(['t', 's0', 's1', 's2'])
  })

  it('gives a teacher nine at a time, cameras first, and asks only for those', () => {
    const people = students(100)
    people[57] = peer('s57', { video: true })
    const first = arrange(people, peer('me', { role: 'host' }), false, 0)
    expect(first.main).toBeUndefined()
    expect(ids(first.tiles).slice(0, 3)).toEqual(['me', 's57', 's0'])
    expect(first).toMatchObject({ pages: 12, page: 0 })
    expect(first.looking).toHaveLength(8)
    const lastPage = arrange(people, peer('me', { role: 'host' }), false, 11)
    expect(ids(lastPage.tiles)).toEqual(['s98', 's99'])
  })

  it('goes back when a page is gone, and shows everyone small beside a shared screen', () => {
    expect(arrange(students(2), peer('me', { role: 'host' }), false, 7).page).toBe(0)
    const scene = arrange([teacher, ...students(1)], peer('me'), true, 0)
    expect(scene.main).toBeUndefined()
    expect(ids(scene.tiles)).toEqual(['t', 'me', 's0'])
  })
})

it('lists raised hands first, then teachers, then by name', () => {
  const people = [peer('b'), peer('a'), teacher, peer('z', { hand_raised: true })]
  expect(listed(people, '').map((p) => p.id)).toEqual(['z', 't', 'a', 'b'])
  expect(listed(people, ' Z ').map((p) => p.id)).toEqual(['z'])
})

it('writes the time', () => {
  expect([-5, 247_000, 3_723_000].map(elapsed)).toEqual(['0:00', '4:07', '1:02:03'])
})
