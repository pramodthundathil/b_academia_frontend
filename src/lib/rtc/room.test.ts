import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Mesh } from './mesh'
import type { Person, RoomAccess } from './protocol'
import { Room } from './room'
import { Refused } from './signaling'
import type { Transport } from './transport'

class FakeSocket {
  static OPEN = 1
  static all: FakeSocket[] = []
  readyState = 1
  sent: { type: string; data: Record<string, unknown> }[] = []
  url: string
  onopen?: () => void
  onmessage?: (e: { data: string }) => void
  onclose?: (e: { code: number }) => void
  constructor(url: string) {
    this.url = url
    FakeSocket.all.push(this)
  }
  send(raw: string) {
    this.sent.push(JSON.parse(raw))
  }
  close() {
    this.readyState = 3
  }
  get(type: string, data: unknown = {}) {
    this.onmessage?.({ data: JSON.stringify({ v: 1, type, data }) })
  }
  types() {
    return this.sent.map((m) => m.type)
  }
}

const person = (id: string, more: Partial<Person> = {}): Person => ({
  id, name: id, role: 'student', hand_raised: false, connected: true, audio: false, video: false, screen: false, ...more,
})
const access: RoomAccess = { ws_path: '/rt/ws', ticket: 'T', ice_servers: [] }
const last = () => FakeSocket.all.at(-1)!

function visit(getAccess = vi.fn(async () => access)) {
  const transport = { sync: vi.fn(), add: vi.fn(), remove: vi.fn(), handle: vi.fn(), setTrack: vi.fn(), close: vi.fn() } satisfies Transport
  const make = vi.fn(() => transport)
  const room = new Room(getAccess, make)
  const enter = (you = 'me', participants: Person[] = [person('t', { role: 'host' })]) => {
    last().onopen?.()
    last().get('room_state', { room: 'r', you: person(you), participants, resume: `R${FakeSocket.all.length}`, resume_seconds: 20 })
  }
  return { room, transport, make, getAccess, enter }
}

beforeEach(() => {
  vi.useFakeTimers()
  FakeSocket.all = []
  vi.stubGlobal('WebSocket', FakeSocket)
  vi.stubGlobal('location', { protocol: 'https:', host: 'app.example' })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const settle = () => vi.advanceTimersByTimeAsync(0)
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

describe('a visit', () => {
  it('enters with a ticket kept out of the address', async () => {
    const { room, enter, transport } = visit()
    room.join()
    await settle()
    expect(last().url).toBe('wss://app.example/rt/ws')
    enter()
    expect(last().sent[0]).toEqual({ v: 1, type: 'join_room', data: { ticket: 'T' } })
    expect(room.state.status).toBe('joined')
    expect(transport.sync).toHaveBeenCalledOnce()
  })

  it('resumes the same place after a lost connection', async () => {
    const { room, enter, make, getAccess } = visit()
    room.join()
    await settle()
    enter()
    last().onclose?.({ code: 1006 })
    expect(room.state.status).toBe('reconnecting')
    await wait(500)
    enter()
    expect(last().sent[0]).toMatchObject({ type: 'resume', data: { room: 'r', participant: 'me', resume: 'R1' } })
    expect(room.state.status).toBe('joined')
    expect(make).toHaveBeenCalledOnce() // audio and video were not interrupted
    expect(getAccess).toHaveBeenCalledOnce()
  })

  it.each([{ why: 'the server restarted', code: 1012, tries: 1 }, { why: 'the place was given up', code: 1006, tries: 4 }])('gets a new ticket when $why', async ({ code, tries }) => {
    const { room, enter, make, getAccess } = visit()
    room.join()
    await settle()
    enter()
    // Each try is lost again without an answer; four take longer than the 20 seconds a place is kept.
    for (let i = 0; i < tries; i++) {
      last().onclose?.({ code })
      await wait(7000)
    }
    enter('me2')
    expect(last().sent[0].type).toBe('join_room')
    expect(getAccess).toHaveBeenCalledTimes(2)
    expect(make).toHaveBeenCalledTimes(2)
  })

  it.each([[4002, 'elsewhere'], [4003, 'removed'], [4004, 'class_ended']])('stops for good on %i', async (code, reason) => {
    const { room, enter, transport } = visit()
    room.join()
    await settle()
    enter()
    last().onclose?.({ code })
    await wait(60_000)
    expect(room.state.ended?.reason).toBe(reason)
    expect(FakeSocket.all).toHaveLength(1)
    expect(transport.close).toHaveBeenCalled()
  })

  it('stops when Django refuses, and keeps trying when it cannot be reached', async () => {
    const no = visit(vi.fn(async () => Promise.reject(new Refused('This live class has ended.'))))
    no.room.join()
    await wait(20_000)
    expect(no.getAccess).toHaveBeenCalledOnce()
    expect(no.room.state.ended).toEqual({ reason: 'refused', message: 'This live class has ended.' })
    const offline = visit(vi.fn(async () => Promise.reject(new Error('offline'))))
    offline.room.join()
    await wait(20_000)
    expect(offline.getAccess.mock.calls.length).toBeGreaterThan(3)
    offline.room.leave()
  })

  it('leaves for good, even while still connecting', async () => {
    const { room } = visit()
    room.join()
    room.leave()
    await wait(60_000)
    expect(FakeSocket.all).toHaveLength(0)
    expect(room.state.ended?.reason).toBe('left')
  })
})

describe('people and media', () => {
  const track = () => ({ stop: vi.fn(), contentHint: '' }) as unknown as MediaStreamTrack

  async function inside() {
    const v = visit()
    v.room.join()
    await settle()
    v.enter()
    return v
  }

  it('follows who is here', async () => {
    const { room, transport } = await inside()
    last().get('participant_joined', person('s'))
    last().get('participant_updated', person('s', { connected: false }))
    expect(transport.add).toHaveBeenCalledOnce()
    last().get('participant_updated', person('s', { audio: true }))
    expect(transport.add).toHaveBeenCalledTimes(2) // back again
    last().get('raise_hand', { participant: 's' })
    expect(room.state.people[1]).toMatchObject({ id: 's', audio: true, hand_raised: true })
    last().get('participant_left', { id: 's', reason: 'left' })
    expect(room.state.people).toHaveLength(1)
    expect(transport.remove).toHaveBeenCalledWith('s')
  })

  it('turns the microphone off when the teacher mutes, and really stops it', async () => {
    const { room, transport } = await inside()
    const mic = track()
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [mic] }) } })
    await room.toggle('audio', true)
    expect(transport.setTrack).toHaveBeenCalledWith('audio', mic)
    expect(last().sent.at(-1)).toMatchObject({ type: 'media_state', data: { audio: true, video: false, screen: false } })
    last().get('mute_participant', { by: 't' })
    expect(mic.stop).toHaveBeenCalled()
    expect(transport.setTrack).toHaveBeenLastCalledWith('audio', null)
    expect(last().sent.at(-1)).toMatchObject({ data: { audio: false } })
    expect(room.state.notice).toContain('teacher muted you')
  })

  it('explains a blocked camera, and stops a camera that arrives after leaving', async () => {
    const { room } = await inside()
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => Promise.reject(new DOMException('', 'NotAllowedError')) } })
    await room.toggle('video', true)
    expect(room.state).toMatchObject({ busy: null, mine: {} })
    expect(room.state.notice).toContain('blocking the camera')
    const late = track()
    let give = (_: unknown) => {}
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => new Promise((ok) => (give = ok)) } })
    const asking = room.toggle('video', true)
    room.leave()
    give({ getTracks: () => [late] })
    await asking
    expect(late.stop).toHaveBeenCalled()
    expect(room.state.mine).toEqual({})
  })
})

describe('direct connections', () => {
  class FakePeer {
    static all: FakePeer[] = []
    connectionState = 'new'
    signalingState = 'stable'
    localDescription = { sdp: 'local' }
    remoteDescription: unknown = null
    lines: { direction: string; sender: { replaceTrack: () => Promise<void> }; receiver: { track: string } }[] = []
    added: unknown[] = []
    onconnectionstatechange?: () => void
    constructor() {
      FakePeer.all.push(this)
    }
    addTransceiver() {
      this.lines.push({ direction: 'sendrecv', sender: { replaceTrack: async () => {} }, receiver: { track: `t${this.lines.length}` } })
    }
    getTransceivers() {
      return this.lines
    }
    async setLocalDescription() {
      this.signalingState = this.signalingState === 'stable' && !this.remoteDescription ? 'have-local-offer' : 'stable'
    }
    async setRemoteDescription(d: { type: string }) {
      this.remoteDescription = d
      if (d.type === 'offer') for (let i = 0; i < 3; i++) this.addTransceiver()
    }
    async addIceCandidate(c: unknown) {
      this.added.push(c)
    }
    close() {
      this.connectionState = 'closed'
    }
  }

  function mesh(me: string, ...others: string[]) {
    FakePeer.all = []
    vi.stubGlobal('RTCPeerConnection', FakePeer)
    const send = vi.fn()
    const onTracks = vi.fn()
    const m = new Mesh([], { send, onTracks, onLink: vi.fn() })
    m.sync(person(me), others.map((id) => person(id)))
    return { m, send, onTracks }
  }

  it('makes exactly one side of each pair offer', async () => {
    const { send } = mesh('b', 'a', 'c')
    await settle()
    expect(send.mock.calls.map(([type, d]) => [type, d.to])).toEqual([['offer', 'c']])
  })

  it('ignores replies to an earlier attempt', async () => {
    const { m, send } = mesh('a', 'b')
    await settle()
    const first = send.mock.calls[0][1].pc
    FakePeer.all[0].connectionState = 'failed'
    FakePeer.all[0].onconnectionstatechange?.()
    await settle()
    const second = send.mock.calls[1][1].pc
    expect(second).not.toBe(first)
    m.handle({ type: 'answer', data: { from: 'b', pc: first, sdp: 'x' } })
    await settle()
    expect(FakePeer.all[1].remoteDescription).toBeNull()
    m.handle({ type: 'answer', data: { from: 'b', pc: second, sdp: 'x' } })
    await settle()
    expect(FakePeer.all[1].remoteDescription).toMatchObject({ type: 'answer' })
  })

  it('holds candidates that arrive before the connection is ready', async () => {
    const { m, onTracks } = mesh('b', 'a')
    m.handle({ type: 'offer', data: { from: 'a', pc: 'x', sdp: 'o' } })
    m.handle({ type: 'ice_candidate', data: { from: 'a', pc: 'x', candidate: { candidate: 'c1' } } })
    await settle()
    expect(FakePeer.all[0].added).toEqual([{ candidate: 'c1' }])
    expect(onTracks).toHaveBeenCalledWith('a', { audio: 't0', video: 't1', screen: 't2' })
    m.close()
    expect(FakePeer.all[0].connectionState).toBe('closed')
  })
})
