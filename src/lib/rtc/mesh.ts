import type { Message, Person } from './protocol'
import { KINDS, type Kind, type Transport, type TransportEvents } from './transport'

const RETRY_AFTER = 4000 // a short wobble often mends itself
const CONNECT_LIMIT = 12_000

type Peer = {
  person: string
  label: string
  pc: RTCPeerConnection
  waiting: RTCIceCandidateInit[]
  timer?: ReturnType<typeof setTimeout>
}

/**
 * Prototype: every browser connects to every other one. Each person uploads one copy of their
 * camera per listener, so it suits a handful of people. See docs/liveclass/PROTOTYPE.md.
 *
 * In each pair, the one with the smaller id always makes the offer, so offers never cross. Every
 * offer starts a fresh connection with its own label, and answers with an old label are ignored.
 */
export class Mesh implements Transport {
  private readonly servers: RTCIceServer[]
  private readonly on: TransportEvents
  private readonly peers = new Map<string, Peer>()
  private readonly tracks = new Map<Kind, MediaStreamTrack>()
  private me = ''
  private closed = false

  constructor(servers: RTCIceServer[], events: TransportEvents) {
    this.servers = servers
    this.on = events
  }

  sync(me: Person, people: Person[]) {
    this.me = me.id
    const here = new Set(people.map((p) => p.id))
    for (const id of this.peers.keys()) if (!here.has(id)) this.remove(id)
    people.forEach((p) => this.add(p))
  }

  add(person: Person) {
    const peer = this.peers.get(person.id)
    if (person.connected && this.offers(person.id) && peer?.pc.connectionState !== 'connected') void this.offer(person.id)
  }

  remove(person: string) {
    this.drop(this.peers.get(person))
    this.peers.delete(person)
  }

  handle({ type, data }: Message) {
    const from = data.from as string
    const label = data.pc as string
    if (type === 'offer') {
      if (!this.offers(from)) void this.answer(from, label, data.sdp as string)
      return
    }
    const peer = this.peers.get(from)
    if (!peer || peer.label !== label) return
    if (type === 'answer') void this.accept(peer, data.sdp as string)
    else if (type === 'ice_candidate') {
      const candidate = data.candidate as RTCIceCandidateInit
      if (peer.pc.remoteDescription) this.candidate(peer, candidate)
      else peer.waiting.push(candidate)
    }
  }

  setTrack(kind: Kind, track: MediaStreamTrack | null) {
    if (track) this.tracks.set(kind, track)
    else this.tracks.delete(kind)
    const index = KINDS.indexOf(kind)
    for (const peer of this.peers.values()) {
      peer.pc.getTransceivers()[index]?.sender.replaceTrack(track).catch(() => {}) // closed meanwhile
    }
  }

  close() {
    this.closed = true
    for (const id of [...this.peers.keys()]) this.remove(id)
  }

  private offers(other: string) {
    return this.me < other
  }

  private open(person: string, label: string): Peer {
    this.drop(this.peers.get(person))
    const pc = new RTCPeerConnection({ iceServers: this.servers, bundlePolicy: 'max-bundle' })
    const peer: Peer = { person, label, pc, waiting: [] }
    this.peers.set(person, peer)
    this.on.onLink(person, 'connecting')
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) this.on.send('ice_candidate', { to: person, pc: label, candidate: candidate.toJSON() })
    }
    pc.onconnectionstatechange = () => {
      if (this.peers.get(person) !== peer) return
      clearTimeout(peer.timer)
      if (pc.connectionState === 'connected') return this.on.onLink(person, 'connected')
      this.on.onLink(person, 'connecting')
      if (pc.connectionState === 'failed') this.again(peer, 0)
      else this.again(peer, pc.connectionState === 'disconnected' ? RETRY_AFTER : CONNECT_LIMIT)
    }
    this.again(peer, CONNECT_LIMIT)
    return peer
  }

  /** Start this pair over unless it connects in time. The other side waits for our offer. */
  private again(peer: Peer, wait: number) {
    if (!this.offers(peer.person)) return
    clearTimeout(peer.timer)
    peer.timer = setTimeout(() => {
      if (this.peers.get(peer.person) === peer && peer.pc.connectionState !== 'connected') void this.offer(peer.person)
    }, wait)
  }

  private drop(peer?: Peer) {
    if (!peer) return
    clearTimeout(peer.timer)
    peer.pc.onicecandidate = peer.pc.onconnectionstatechange = null
    peer.pc.close()
  }

  private async offer(person: string) {
    if (this.closed) return
    const peer = this.open(person, crypto.getRandomValues(new Uint32Array(2)).join('-'))
    for (const kind of KINDS) peer.pc.addTransceiver(kind === 'audio' ? 'audio' : 'video', { direction: 'sendrecv' })
    await this.attempt(peer, async () => {
      await this.fill(peer)
      await peer.pc.setLocalDescription()
      this.on.send('offer', { to: person, pc: peer.label, sdp: peer.pc.localDescription!.sdp })
    })
  }

  private async answer(person: string, label: string, sdp: string) {
    if (this.closed) return
    const peer = this.open(person, label)
    await this.attempt(peer, async () => {
      await peer.pc.setRemoteDescription({ type: 'offer', sdp })
      for (const t of peer.pc.getTransceivers()) t.direction = 'sendrecv'
      await this.fill(peer)
      await peer.pc.setLocalDescription()
      this.on.send('answer', { to: person, pc: label, sdp: peer.pc.localDescription!.sdp })
      this.ready(peer)
    })
  }

  private async accept(peer: Peer, sdp: string) {
    if (peer.pc.signalingState !== 'have-local-offer') return
    await this.attempt(peer, async () => {
      await peer.pc.setRemoteDescription({ type: 'answer', sdp })
      this.ready(peer)
    })
  }

  /** The three media lines are always in the order of KINDS, so no names need to be sent. */
  private async fill(peer: Peer) {
    const lines = peer.pc.getTransceivers()
    await Promise.all(KINDS.map((kind, i) => lines[i]?.sender.replaceTrack(this.tracks.get(kind) ?? null)))
  }

  private ready(peer: Peer) {
    peer.waiting.splice(0).forEach((c) => this.candidate(peer, c))
    const lines = peer.pc.getTransceivers()
    this.on.onTracks(peer.person, Object.fromEntries(KINDS.map((kind, i) => [kind, lines[i]?.receiver.track])))
  }

  private candidate(peer: Peer, candidate: RTCIceCandidateInit) {
    peer.pc.addIceCandidate(candidate).catch((error: unknown) => console.warn('ICE candidate refused', error))
  }

  /** A connection closed half way through is normal. Anything else is started over by the timer. */
  private async attempt(peer: Peer, steps: () => Promise<void>) {
    try {
      await steps()
    } catch (error) {
      if (this.peers.get(peer.person) === peer) console.warn('Connection attempt failed', error)
    }
  }
}
