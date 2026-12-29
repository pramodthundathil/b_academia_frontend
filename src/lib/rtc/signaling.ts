import { CLOSED, type EndReason, type Message, type RoomAccess, type RoomSnapshot } from './protocol'

type Handlers = {
  /** `isNew` is false when the same visit continued after a lost connection. */
  onRoom: (snapshot: RoomSnapshot, access: RoomAccess, isNew: boolean) => void
  onMessage: (message: Message) => void
  onLost: () => void
  onEnd: (reason: EndReason, message?: string) => void
}

/** Thrown by `getAccess` when trying again cannot help, such as when the class has ended. */
export class Refused extends Error {}

const WAITS = [300, 1000, 2000, 4000, 5000]
const ANSWER_LIMIT = 10_000

/** One visit to a room. It reconnects by itself until the visit is over. */
export class Signaling {
  private readonly getAccess: () => Promise<RoomAccess>
  private readonly on: Handlers
  private ws: WebSocket | null = null
  private access: RoomAccess | null = null
  private place: { room: string; participant: string; resume: string; until: number; seconds: number } | null = null
  private failures = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private over = false
  private inside = false
  private isTimeUp = false

  constructor(getAccess: () => Promise<RoomAccess>, handlers: Handlers) {
    this.getAccess = getAccess
    this.on = handlers
  }

  start() {
    void this.connect()
  }

  send(type: string, data: object = {}) {
    if (this.inside && this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ v: 1, type, data }))
  }

  leave() {
    if (this.over) return
    this.send('leave_room')
    this.end('left')
  }

  private end(reason: EndReason, message?: string) {
    if (this.over) return
    this.over = true
    clearTimeout(this.timer)
    this.drop()
    this.on.onEnd(reason, message)
  }

  private drop() {
    const ws = this.ws
    this.ws = null
    this.inside = false
    ws?.close()
  }

  private async connect() {
    const place = this.place && Date.now() < this.place.until ? this.place : null
    if (!place) {
      this.place = null
      try {
        this.access = await this.getAccess()
      } catch (error) {
        if (error instanceof Refused) this.end('refused', error.message)
        else this.retry()
        return
      }
    }
    if (this.over || !this.access) return
    const { ws_path, ticket } = this.access
    const ws = new WebSocket(new URL(ws_path, `${location.protocol}//${location.host}`).href.replace(/^http/, 'ws'))
    this.ws = ws
    // A network that swallows packets gives no error, so do not wait for ever.
    const limit = setTimeout(() => ws === this.ws && this.lost(0), ANSWER_LIMIT)
    ws.onopen = () => {
      const [type, data] = place
        ? ['resume', { room: place.room, participant: place.participant, resume: place.resume }]
        : ['join_room', { ticket }]
      ws.send(JSON.stringify({ v: 1, type, data }))
    }
    ws.onmessage = (event) => {
      if (ws !== this.ws) return
      const { type, data = {} } = JSON.parse(event.data as string) as Message
      if (type === 'room_state') {
        clearTimeout(limit)
        const snapshot = data as unknown as RoomSnapshot
        this.failures = 0
        this.inside = true
        this.place = { room: snapshot.room, participant: snapshot.you.id, resume: snapshot.resume, seconds: snapshot.resume_seconds, until: Infinity }
        this.on.onRoom(snapshot, this.access!, !place)
      } else if (type === 'error' && !this.inside && data.code === 'room_full') {
        this.end('refused', data.message as string)
      } else {
        if (type === 'room_closed') this.isTimeUp = data.reason === 'time_up'
        this.on.onMessage({ type, data })
      }
    }
    ws.onclose = (event) => {
      clearTimeout(limit)
      if (ws === this.ws) this.lost(event.code)
    }
  }

  private lost(code: number) {
    const wasInside = this.inside
    this.drop()
    if (this.over) return
    if (code === CLOSED.room) return this.end(this.isTimeUp ? 'time_up' : 'class_ended')
    if (code === CLOSED.replaced) return this.end('elsewhere')
    if (code === CLOSED.removed) return this.end('removed')
    if (code === CLOSED.unauthorized || code === CLOSED.restart) this.place = null
    else if (wasInside && this.place) this.place.until = Date.now() + this.place.seconds * 1000
    if (code === CLOSED.tooFast) this.failures = Math.max(this.failures, 2)
    if (wasInside) this.on.onLost()
    this.retry()
  }

  private retry() {
    if (this.over) return
    const wait = WAITS[Math.min(this.failures++, WAITS.length - 1)]
    // Spread out, so a whole class does not come back in the same instant.
    this.timer = setTimeout(() => void this.connect(), wait * (0.7 + Math.random() * 0.6))
  }
}
