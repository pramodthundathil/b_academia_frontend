import { allowedByApp, isInApp } from '../app'
import type { ChatMessage, EndReason, Message, Person, RoomAccess, RoomSnapshot } from './protocol'
import { Sfu } from './sfu'
import { Signaling } from './signaling'
import type { Kind, Link, Tracks, Transport, TransportEvents } from './transport'

export type Peer = Person & { tracks: Tracks; link: Link }

export type RoomState = {
  status: 'connecting' | 'joined' | 'reconnecting' | 'ended'
  ended?: { reason: EndReason; message?: string }
  me: Person | null
  people: Peer[]
  /** What this browser is sending. */
  mine: Tracks
  /** Being turned on or off now. */
  busy: Kind | null
  notice: string
  /** Oldest first. */
  chat: ChatMessage[]
  /** Everything said and shown now is kept. */
  recording: boolean
  /** By this device's clock, corrected by the server's. */
  timer: { startedAt: number; endsAt: number } | null
  /** The server has warned that the class is almost over. */
  isEnding: boolean
  /** What the teacher may still add. */
  extension: { minutes: number; left: number }
}

const CHAT_KEPT = 1000
const WARNING_SECONDS = 300

type MakeTransport = (access: RoomAccess, events: TransportEvents) => Transport

const START: RoomState = { status: 'connecting', me: null, people: [], mine: {}, busy: null, notice: '', chat: [], recording: false, timer: null, isEnding: false, extension: { minutes: 0, left: 0 } }

/** A visit to a live class. Screens read `state` and call these methods; they never see WebRTC. */
export class Room {
  state = START
  private readonly signaling: Signaling
  private readonly makeTransport: MakeTransport
  private readonly listeners = new Set<() => void>()
  private transport: Transport | null = null
  private timer: RoomState['timer'] = null

  constructor(getAccess: () => Promise<RoomAccess>, makeTransport: MakeTransport = (a, e) => new Sfu(a.ice_servers, e)) {
    this.makeTransport = makeTransport
    const getTimedAccess = async () => {
      const access = await getAccess()
      const ahead = Date.now() - Date.parse(access.server_time) // of the server's clock
      this.timer = { startedAt: Date.parse(access.started_at) + ahead, endsAt: Date.parse(access.ends_at) + ahead }
      this.set({ extension: { minutes: access.extend_minutes, left: access.extensions_left } })
      return access
    }
    this.signaling = new Signaling(getTimedAccess, {
      onRoom: (snapshot, access, isNew) => this.entered(snapshot, access, isNew),
      onMessage: (message) => this.heard(message),
      onLost: () => this.set({ status: 'reconnecting' }),
      onEnd: (reason, message) => this.finish(reason, message),
    })
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  getState = () => this.state

  join() {
    this.signaling.start()
  }

  leave() {
    this.signaling.leave()
  }

  raiseHand(up: boolean) {
    this.signaling.send(up ? 'raise_hand' : 'lower_hand')
  }

  lowerHand(participant: string) {
    this.signaling.send('lower_hand', { participant })
  }

  mute(participant: string) {
    this.signaling.send('mute_participant', { participant })
  }

  /** Let a student use their microphone or camera, or stop them. */
  allow(participant: string, what: { audio?: boolean; video?: boolean }) {
    this.signaling.send('allow_media', { participant, ...what })
  }

  /** Let every student speak, or silence them all. Also for those who come later. */
  allowAll(audio: boolean) {
    this.signaling.send('allow_all', { audio })
  }

  say(text: string) {
    this.signaling.send('chat', { text })
  }

  /** Add messages, such as older ones from Django. Any that are here already stay as they are. */
  addChat(messages: ChatMessage[]) {
    const known = new Set(this.state.chat.map((m) => m.id))
    const fresh = messages.filter((m) => !known.has(m.id))
    if (!fresh.length) return
    const chat = [...this.state.chat, ...fresh].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    this.set({ chat: chat.slice(-CHAT_KEPT) })
  }

  look(people: string[]) {
    this.transport?.look(people)
  }

  tell(notice: string) {
    this.set({ notice })
  }

  dismiss() {
    this.set({ notice: '' })
  }

  /** Turn the microphone, camera or screen on or off. */
  async toggle(kind: Kind, on: boolean) {
    if (this.state.busy || this.state.status === 'ended' || on === !!this.state.mine[kind]) return
    if (!on) return this.setTrack(kind, null)
    this.set({ busy: kind, notice: '' })
    try {
      const track = await capture(kind)
      if (this.isOver() || !this.may(kind)) return track.stop() // things changed while the browser was asking
      track.onended = () => {
        if (this.state.mine[kind] !== track) return
        this.setTrack(kind, null)
        if (kind !== 'screen') this.set({ notice: `Your ${NAMES[kind]} was disconnected.` })
      }
      this.setTrack(kind, track)
    } catch (error) {
      this.set({ notice: whyNot(kind, error) })
    } finally {
      this.set({ busy: null })
    }
  }

  private may(kind: Kind) {
    const { me } = this.state
    return kind === 'screen' || !me || (kind === 'audio' ? me.audio_allowed : me.video_allowed)
  }

  /** News about ourselves. What the teacher no longer allows is really turned off, not only hidden. */
  private setMe(me: Person) {
    this.set({ me })
    for (const kind of ['audio', 'video'] as const) {
      if (this.may(kind) || !this.state.mine[kind]) continue
      this.setTrack(kind, null)
      this.set({ notice: kind === 'audio' ? 'The teacher muted you. Raise your hand if you want to speak.' : 'The teacher turned off your camera.' })
    }
  }

  private isOver() {
    return this.state.status === 'ended'
  }

  private set(change: Partial<RoomState>) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((l) => l())
  }

  private setTrack(kind: Kind, track: MediaStreamTrack | null) {
    this.state.mine[kind]?.stop() // also turns the camera light off
    const mine = { ...this.state.mine }
    if (track) mine[kind] = track
    else delete mine[kind]
    this.set({ mine })
    this.transport?.setTrack(kind, track)
    this.tellMedia()
  }

  private tellMedia() {
    const { audio, video, screen } = this.state.mine
    this.signaling.send('media_state', { audio: !!audio, video: !!video, screen: !!screen })
  }

  private entered({ you, participants, chat = [], recording = false, seconds_left }: RoomSnapshot, access: RoomAccess, isNew: boolean) {
    const before = new Map(this.state.people.map((p) => [p.id, p]))
    this.set({
      status: 'joined',
      me: you,
      timer: this.timer,
      recording,
      people: participants.map((p) => ({ tracks: {}, link: 'connecting', ...(isNew ? {} : before.get(p.id)), ...p })),
    })
    if (seconds_left !== undefined) this.setEnd(seconds_left, seconds_left <= WARNING_SECONDS)
    this.addChat(chat)
    if (isNew || !this.transport) {
      this.transport?.close()
      const transport = this.makeTransport(access, {
        send: (type, data) => this.signaling.send(type, data),
        onTracks: (id, tracks) => this.change(id, { tracks }),
        onLink: (id, link) => this.change(id, { link }),
      })
      this.transport = transport
      for (const kind of ['audio', 'video', 'screen'] as const) {
        const track = this.state.mine[kind]
        if (track) transport.setTrack(kind, track)
      }
    }
    this.transport.sync(you, participants)
    this.setMe(you)
    this.tellMedia() // anything changed while we were away
  }

  /** The server says how much time is left, so a wrong clock on this device does not matter. */
  private setEnd(secondsLeft: number, isEnding: boolean) {
    if (this.timer) this.timer = { ...this.timer, endsAt: Date.now() + secondsLeft * 1000 }
    this.set({ timer: this.timer, isEnding })
  }

  private change(id: string, change: Partial<Peer>) {
    this.set({ people: this.state.people.map((p) => (p.id === id ? { ...p, ...change } : p)) })
  }

  private heard(message: Message) {
    const { type, data } = message
    if (type === 'participant_joined' || type === 'participant_updated') {
      const person = data as unknown as Person
      if (person.id === this.state.me?.id) return this.setMe(person)
      const known = this.state.people.find((p) => p.id === person.id)
      if (known) this.change(person.id, person)
      else this.set({ people: [...this.state.people, { ...person, tracks: {}, link: 'connecting' }] })
      if (!known || (person.connected && !known.connected)) this.transport?.add(person)
    } else if (type === 'participant_left') {
      this.transport?.remove(data.id as string)
      this.set({ people: this.state.people.filter((p) => p.id !== data.id) })
    } else if (type === 'chat') {
      this.addChat([data as unknown as ChatMessage])
    } else if (type === 'recording_state') {
      this.set({ recording: data.recording === true })
    } else if (type === 'time_warning') {
      this.setEnd(data.seconds_left as number, true)
    } else if (type === 'time_extended') {
      const seconds = data.seconds_left as number
      this.setEnd(seconds, seconds <= WARNING_SECONDS)
      const left = data.extensions_left as number | undefined
      if (left !== undefined) this.set({ extension: { ...this.state.extension, left } })
      this.set({ notice: `The class was extended by ${data.minutes} minutes.` })
    } else if (type === 'raise_hand' || type === 'lower_hand') {
      const hand_raised = type === 'raise_hand'
      if (data.participant === this.state.me?.id) this.set({ me: { ...this.state.me!, hand_raised } })
      else this.change(data.participant as string, { hand_raised })
    } else if (type === 'error') {
      // Our pages and the server come from the same version, unless the server was not restarted.
      if (data.code === 'unknown_type') return this.set({ notice: 'The live class server is an older version. It must be restarted.' })
      // The person has just left, or a connection attempt is about to be repeated.
      if (!['no_participant', 'offer_pending', 'bad_offer'].includes(data.code as string)) this.set({ notice: data.message as string })
    } else {
      this.transport?.handle(message)
    }
  }

  private finish(reason: EndReason, message?: string) {
    this.transport?.close()
    this.transport = null
    Object.values(this.state.mine).forEach((t) => t.stop())
    this.set({ status: 'ended', ended: { reason, message }, people: [], mine: {} })
  }
}

const NAMES: Record<Kind, string> = { audio: 'microphone', video: 'camera', screen: 'screen' }

async function capture(kind: Kind): Promise<MediaStreamTrack> {
  if (!navigator.mediaDevices) throw new DOMException('', 'SecurityError')
  if (kind !== 'screen' && isInApp() && !(await allowedByApp(kind))) throw new DOMException('', 'AppNotAllowedError')
  const stream =
    kind === 'screen'
      ? await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { max: 15 } }, audio: false })
      : await navigator.mediaDevices.getUserMedia(
          kind === 'audio'
            ? { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }
            : { video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } } },
        )
  const track = stream.getTracks()[0]
  if (kind === 'screen') track.contentHint = 'detail' // keep words sharp
  return track
}

function whyNot(kind: Kind, error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (kind === 'screen') {
    return name === 'NotAllowedError' ? 'The screen was not shared.' : 'This browser cannot share the screen.'
  }
  const it = NAMES[kind]
  if (name === 'AppNotAllowedError') return `The app may not use your ${it}. Allow it for this app in your phone’s settings, then try again.`
  if (name === 'NotAllowedError') return `Your browser is blocking the ${it}. Allow it in the browser’s address bar, then try again.`
  if (name === 'NotFoundError') return `No ${it} was found on this device.`
  if (name === 'NotReadableError') return `Another app may be using your ${it}. Close it and try again.`
  if (name === 'SecurityError') return `The ${it} only works on a secure (https) address.`
  return `The ${it} could not be turned on.`
}
