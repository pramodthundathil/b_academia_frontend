import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Person, RoomAccess } from './protocol'
import { Room } from './room'
import { Sfu } from './sfu'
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
  id, name: id, role: 'student', hand_raised: false, connected: true, audio: false, video: false, screen: false, audio_allowed: true, video_allowed: true, ...more,
})
const access: RoomAccess = {
  ws_path: '/rt/ws', ticket: 'T', ice_servers: [], started_at: '2026-01-01T10:00:00Z', duration_minutes: 40, server_time: '2026-01-01T10:05:00Z',
  ends_at: '2026-01-01T10:40:00Z', extend_minutes: 10, extensions_left: 2,
}
const last = () => FakeSocket.all.at(-1)!

function visit(getAccess = vi.fn(async () => access)) {
  const transport = { sync: vi.fn(), add: vi.fn(), remove: vi.fn(), handle: vi.fn(), look: vi.fn(), setTrack: vi.fn(), close: vi.fn() } satisfies Transport
  const make = vi.fn(() => transport)
  const room = new Room(getAccess, make)
  const enter = (you = 'me', participants: Person[] = [person('t', { role: 'host' })]) => {
    last().onopen?.()
    last().get('room_state', { room: 'r', you: person(you), participants, chat: [], resume: `R${FakeSocket.all.length}`, resume_seconds: 20 })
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
  it('goes to the live server when that has its own address', async () => {
    const { room } = visit(vi.fn(async () => ({ ...access, ws_path: 'https://live.example/rt/ws' })))
    room.join()
    await settle()
    expect(last().url).toBe('wss://live.example/rt/ws')
  })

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
    last().get('participant_updated', person('me', { audio_allowed: false }))
    expect(mic.stop).toHaveBeenCalled()
    expect(transport.setTrack).toHaveBeenLastCalledWith('audio', null)
    expect(last().sent.at(-1)).toMatchObject({ data: { audio: false } })
    expect(room.state.notice).toContain('teacher muted you')
    const again = track()
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [again] }) } })
    await room.toggle('audio', true)
    expect(again.stop).toHaveBeenCalled()
    expect(room.state.mine).toEqual({})
  })

  it('keeps the chat in order and each message once', async () => {
    const { room } = await inside()
    const say = (id: string, minute: number) => ({ id, name: 'Asha', role: 'student', text: id, at: `2026-01-01T10:0${minute}:00Z` })
    last().get('chat', say('b', 2))
    room.addChat([say('b', 2), say('a', 1)]) // older ones from Django
    last().get('chat', say('c', 3))
    expect(room.state.chat.map((m) => m.id)).toEqual(['a', 'b', 'c'])
  })

  it('times the class by the server, not by this device', async () => {
    vi.setSystemTime(new Date('2030-05-05T00:00:00Z')) // a wrong clock
    const { room } = await inside()
    expect(Date.now() - room.state.timer!.startedAt).toBeCloseTo(5 * 60_000, -3)
    expect(room.state.timer!.endsAt - Date.now()).toBeCloseTo(35 * 60_000, -3)
    expect(room.state.isEnding).toBe(false)
  })

  it('counts down after a warning, and stops when the teacher adds time', async () => {
    const { room, enter } = visit()
    room.join()
    await settle()
    enter()
    last().get('time_warning', { seconds_left: 300 })
    expect(room.state.isEnding).toBe(true)
    expect(room.state.timer!.endsAt - Date.now()).toBe(300_000)
    last().get('time_extended', { seconds_left: 900, minutes: 10, extensions_left: 1 })
    expect(room.state).toMatchObject({ isEnding: false, extension: { minutes: 10, left: 1 }, notice: 'The class was extended by 10 minutes.' })
    expect(room.state.timer!.endsAt - Date.now()).toBe(900_000)
  })

  it('tells a class whose time is up from one that the teacher ended', async () => {
    for (const [reason, end] of [['time_up', 'time_up'], ['ended', 'class_ended']]) {
      const { room, enter } = visit()
      room.join()
      await settle()
      enter()
      last().get('room_closed', { reason })
      last().onclose?.({ code: 4004 })
      expect(room.state.ended?.reason).toBe(end)
    }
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

describe('connections to the media server', () => {
  class FakePeer {
    static all: FakePeer[] = []
    connectionState = 'new'
    signalingState = 'stable'
    localDescription = { sdp: 'local' }
    remote = ''
    lines: { kind: string; sender: { replaceTrack: ReturnType<typeof vi.fn> }; receiver: { track: string } }[] = []
    onconnectionstatechange?: (() => void) | null
    constructor() {
      FakePeer.all.push(this)
    }
    addTransceiver(kind: string) {
      this.lines.push({ kind, sender: { replaceTrack: vi.fn(async () => {}) }, receiver: { track: `track${this.lines.length}` } })
    }
    getTransceivers() {
      return this.lines
    }
    async setLocalDescription() {
      this.signalingState = 'have-local-offer'
    }
    async setRemoteDescription({ sdp }: { sdp: string }) {
      this.remote = sdp
      this.signalingState = 'stable'
    }
    close() {
      this.connectionState = 'closed'
    }
    becomes(state: string) {
      this.connectionState = state
      this.onconnectionstatechange?.()
    }
  }

  async function sfu(...people: Person[]) {
    FakePeer.all = []
    vi.stubGlobal('RTCPeerConnection', FakePeer)
    const send = vi.fn()
    const onTracks = vi.fn()
    const s = new Sfu([], { send, onTracks, onLink: vi.fn() })
    s.sync(person('me'), people)
    await settle()
    const offers = () => send.mock.calls.filter(([type]) => type === 'offer').map(([, d]) => d)
    return { s, send, onTracks, offers }
  }

  it('opens a sending connection only when there is something to send', async () => {
    const { s, offers } = await sfu(person('t'))
    expect(offers().map((o) => o.for)).toEqual(['receive'])
    s.setTrack('audio', null)
    s.setTrack('audio', 'mic' as unknown as MediaStreamTrack)
    await settle()
    s.setTrack('video', 'camera' as unknown as MediaStreamTrack)
    await settle()
    expect(offers().map((o) => o.for)).toEqual(['receive', 'send'])
    expect(FakePeer.all[1].lines.map((l) => l.kind)).toEqual(['mic', 'video', 'video'])
    expect(FakePeer.all[1].lines[1].sender.replaceTrack).toHaveBeenCalledWith('camera')
  })

  it('asks for the teacher first and shows what the server put on each line', async () => {
    const { s, send, onTracks, offers } = await sfu(person('a'), person('t', { role: 'host' }))
    expect(send).toHaveBeenCalledWith('watch', { participants: ['t', 'a'] })
    const slots = { audio: ['', 'a', '', '', ''], video: ['t', 'a', '', '', '', '', '', '', ''], screen: 't' }
    s.handle({ type: 'slots', data: { pc: 'earlier', ...slots } })
    expect(onTracks).toHaveBeenLastCalledWith('t', { audio: undefined, video: undefined, screen: undefined })
    s.handle({ type: 'slots', data: { pc: offers()[0].pc, ...slots } })
    expect(onTracks).toHaveBeenCalledWith('a', { audio: 'track1', video: 'track7', screen: undefined })
    expect(onTracks).toHaveBeenCalledWith('t', { audio: undefined, video: 'track6', screen: 'track5' })
  })

  it('starts over after a failure and ignores answers to the earlier attempt', async () => {
    const { s, offers } = await sfu()
    FakePeer.all[0].becomes('failed')
    await wait(1000)
    expect(offers()).toHaveLength(2)
    s.handle({ type: 'answer', data: { pc: offers()[0].pc, sdp: 'old' } })
    s.handle({ type: 'answer', data: { pc: offers()[1].pc, sdp: 'new' } })
    await settle()
    expect(FakePeer.all.map((p) => p.remote)).toEqual(['', 'new'])
    FakePeer.all[1].becomes('connected')
    await wait(60_000)
    expect(offers()).toHaveLength(2)
    FakePeer.all[1].becomes('disconnected')
    await wait(2000)
    FakePeer.all[1].becomes('connected') // it mended itself
    await wait(60_000)
    expect(offers()).toHaveLength(2)
    s.close()
    await wait(60_000)
    expect(offers()).toHaveLength(2)
  })
})
