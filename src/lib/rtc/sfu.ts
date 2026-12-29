import type { Message, Person } from './protocol'
import { KINDS, type Kind, type Link, type Transport, type TransportEvents } from './transport'

const RETRY_AFTER = 4000 // a short wobble often mends itself
const CONNECT_LIMIT = 12_000
const AFTER_FAILURE = 1000
// Lines for other people's media, agreed once. The server decides who is on which line.
const VOICES = 5
const CAMERAS = 9

// Pictures are sent in several qualities, lowest first, and the server picks one for each viewer.
const QUALITIES: Record<Kind, RTCRtpEncodingParameters[] | undefined> = {
  audio: undefined,
  video: [
    { rid: 'q', scaleResolutionDownBy: 4, maxBitrate: 150_000 },
    { rid: 'h', scaleResolutionDownBy: 2, maxBitrate: 500_000 },
    { rid: 'f', scaleResolutionDownBy: 1, maxBitrate: 1_200_000 },
  ],
  screen: [
    { rid: 'q', scaleResolutionDownBy: 2, maxBitrate: 400_000 },
    { rid: 'f', scaleResolutionDownBy: 1, maxBitrate: 1_500_000 },
  ],
}

type Slots = { pc: string; audio: string[]; video: string[]; screen: string }

/**
 * Audio and video by way of our media server: one connection to send, one to receive. People who
 * only watch never open the first. See docs/liveclass/SFU_DESIGN.md.
 */
export class Sfu implements Transport {
  private readonly on: TransportEvents
  private readonly tracks = new Map<Kind, MediaStreamTrack>()
  private readonly receiving: Connection
  private readonly sending: Connection
  private people: Person[] = []
  private slots: Slots | null = null
  private link: Link = 'connecting'
  private looking: string[] | null = null
  private asked = ''

  constructor(servers: RTCIceServer[], events: TransportEvents) {
    this.on = events
    this.receiving = new Connection(servers, 'receive', events.send, (pc) => {
      for (let i = 0; i < VOICES; i++) pc.addTransceiver('audio', { direction: 'recvonly' })
      for (let i = 0; i < 1 + CAMERAS; i++) pc.addTransceiver('video', { direction: 'recvonly' }) // the first is the screen
    })
    this.receiving.onLink = (link) => {
      this.link = link
      this.people.forEach((p) => events.onLink(p.id, link))
    }
    this.sending = new Connection(servers, 'send', events.send, (pc) => {
      for (const kind of KINDS) {
        pc.addTransceiver(this.tracks.get(kind) ?? (kind === 'audio' ? 'audio' : 'video'), {
          direction: 'sendonly',
          sendEncodings: QUALITIES[kind],
        })
      }
    })
  }

  sync(_me: Person, people: Person[]) {
    this.people = people
    this.receiving.ensure()
    if (this.sending.isWanted) this.sending.ensure()
    this.asked = '' // the server may be a new one
    this.show()
    this.watch()
  }

  add(person: Person) {
    if (!this.people.some((p) => p.id === person.id)) this.people = [...this.people, person]
    this.show()
    this.watch()
  }

  remove(person: string) {
    this.people = this.people.filter((p) => p.id !== person)
    this.watch()
  }

  handle({ type, data }: Message) {
    if (type === 'answer') {
      const [label, sdp] = [data.pc as string, data.sdp as string]
      void this.receiving.answered(label, sdp)
      void this.sending.answered(label, sdp)
    } else if (type === 'slots') {
      this.slots = data as unknown as Slots
      this.show()
    }
  }

  setTrack(kind: Kind, track: MediaStreamTrack | null) {
    if (track) this.tracks.set(kind, track)
    else this.tracks.delete(kind)
    if (track && !this.sending.isWanted) this.sending.ensure()
    else this.sending.pc?.getTransceivers()[KINDS.indexOf(kind)]?.sender.replaceTrack(track).catch(() => {}) // closed meanwhile
  }

  close() {
    this.receiving.close()
    this.sending.close()
  }

  look(people: string[]) {
    this.looking = people
    this.watch()
  }

  /** Until the screen says who it shows: the teacher first, because there may be more people than lines. */
  private watch() {
    const everyone = [...this.people].sort((a, b) => Number(b.role === 'host') - Number(a.role === 'host')).map((p) => p.id)
    const participants = (this.looking?.filter((id) => everyone.includes(id)) ?? everyone).slice(0, CAMERAS)
    if (this.asked === participants.join()) return
    this.asked = participants.join()
    this.on.send('watch', { participants })
  }

  private show() {
    const { slots } = this
    const lines = slots?.pc === this.receiving.label ? this.receiving.pc?.getTransceivers() : undefined
    const track = (i: number) => lines?.[i]?.receiver.track
    for (const { id } of this.people) {
      const [voice, camera] = [slots?.audio.indexOf(id) ?? -1, slots?.video.indexOf(id) ?? -1]
      this.on.onTracks(id, {
        audio: voice < 0 ? undefined : track(voice),
        screen: slots?.screen === id ? track(VOICES) : undefined,
        video: camera < 0 ? undefined : track(VOICES + 1 + camera),
      })
      this.on.onLink(id, this.link)
    }
  }
}

/** One connection to the server. It starts over with a new label whenever it fails. */
class Connection {
  pc: RTCPeerConnection | null = null
  label = ''
  isWanted = false
  onLink: (link: Link) => void = () => {}
  private readonly servers: RTCIceServer[]
  private readonly purpose: 'send' | 'receive'
  private readonly send: TransportEvents['send']
  private readonly addLines: (pc: RTCPeerConnection) => void
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(servers: RTCIceServer[], purpose: 'send' | 'receive', send: TransportEvents['send'], addLines: (pc: RTCPeerConnection) => void) {
    this.servers = servers
    this.purpose = purpose
    this.send = send
    this.addLines = addLines
  }

  /** Open it, or start over if it is not working. */
  ensure() {
    if (this.pc?.connectionState !== 'connected') void this.open()
  }

  close() {
    this.isWanted = false
    this.drop()
  }

  async answered(label: string, sdp: string) {
    const { pc } = this
    if (!pc || label !== this.label || pc.signalingState !== 'have-local-offer') return
    await this.attempt(pc, () => pc.setRemoteDescription({ type: 'answer', sdp }))
  }

  private drop() {
    clearTimeout(this.timer)
    if (this.pc) this.pc.onconnectionstatechange = null
    this.pc?.close()
    this.pc = null
  }

  private async open() {
    this.drop()
    this.isWanted = true
    const label = (this.label = crypto.getRandomValues(new Uint32Array(2)).join('-'))
    const pc = (this.pc = new RTCPeerConnection({ iceServers: this.servers, bundlePolicy: 'max-bundle' }))
    this.addLines(pc)
    pc.onconnectionstatechange = () => {
      clearTimeout(this.timer)
      this.onLink(pc.connectionState === 'connected' ? 'connected' : 'connecting')
      if (pc.connectionState === 'failed') this.again(AFTER_FAILURE)
      else if (pc.connectionState !== 'connected') this.again(pc.connectionState === 'disconnected' ? RETRY_AFTER : CONNECT_LIMIT)
    }
    this.onLink('connecting')
    this.again(CONNECT_LIMIT)
    await this.attempt(pc, async () => {
      await pc.setLocalDescription()
      // The server has a fixed address and finds ours by itself, so no candidates need to be sent.
      this.send('offer', { pc: label, for: this.purpose, sdp: pc.localDescription!.sdp })
    })
  }

  private again(wait: number) {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.ensure(), wait)
  }

  /** A connection closed half way through is normal. Anything else is started over by the timer. */
  private async attempt(pc: RTCPeerConnection, step: () => Promise<void>) {
    try {
      await step()
    } catch (error) {
      if (this.pc === pc) console.warn('Connection attempt failed', error)
    }
  }
}
