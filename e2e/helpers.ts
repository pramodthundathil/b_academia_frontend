import { execFileSync } from 'node:child_process'
import { createSocket, type Socket } from 'node:dgram'
import { expect, type Browser, type Page } from '@playwright/test'

type Demo = Record<'password' | 'trainer1' | 'student1' | 'student2' | 'trainer_page' | 'student_page', string>

/** People and a new class, in the containers' own database, or wherever E2E_DEMO makes them. */
export function demo(): Demo {
  const [command, ...args] = (process.env.E2E_DEMO ?? 'docker exec academia-local-django-1 python manage.py live_demo').split(' ')
  const out = execFileSync(command, args, { encoding: 'utf8' })
  return JSON.parse(out.trim().split('\n').at(-1)!)
}

/** A separate browser profile, signed in as one person, that remembers its WebRTC connections. */
export async function person(browser: Browser, email: string, password: string, relayPort = 0): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`${email}: ${m.text()}`))
  page.on('pageerror', (e) => console.log(`${email}: ${e.message}`))
  await page.addInitScript((relayPort) => {
    const w = window as unknown as { peers: RTCPeerConnection[]; sockets: WebSocket[] }
    w.peers = []
    w.sockets = []
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(c?: RTCConfiguration) {
        super(c)
        w.peers.push(this)
      }
      setRemoteDescription(d: RTCSessionDescriptionInit) {
        const sdp = relayPort ? d.sdp!.replace(/(a=candidate:\S+ \d udp \d+ \S+) \d+/g, `$1 ${relayPort}`) : d.sdp
        return super.setRemoteDescription({ type: d.type, sdp })
      }
    }
    window.WebSocket = class extends WebSocket {
      constructor(u: string | URL, p?: string | string[]) {
        super(u, p)
        if (String(u).includes('/rt/ws')) w.sockets.push(this)
      }
    }
  }, relayPort)
  await page.goto('/login')
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel(/password/i).first().fill(password)
  await page.getByRole('button', { name: /sign in|log in/i }).click()
  await expect(page).not.toHaveURL(/login/)
  return page
}

type Flow = { audioPackets: number; frames: number; screenFrames: number; loudness: number; lost: number; resent: number; width: number }

/** What this browser is really receiving. Lines 0 to 4 are voices, 5 is the screen, the rest cameras. */
export const receiving = (page: Page): Promise<Flow> =>
  page.evaluate(async () => {
    const flow = { audioPackets: 0, frames: 0, screenFrames: 0, loudness: 0, lost: 0, resent: 0, width: 0 }
    for (const p of (window as unknown as { peers: RTCPeerConnection[] }).peers) {
      const lines = p.getTransceivers()
      if (p.connectionState !== 'connected' || lines[0].direction !== 'recvonly') continue
      for (const s of (await p.getStats()).values()) {
        if (s.type !== 'inbound-rtp') continue
        const line = lines.findIndex((t) => t.mid === s.mid)
        if (line < 5) flow.audioPackets += s.packetsReceived
        if (line < 5) flow.loudness += s.totalAudioEnergy ?? 0
        if (line === 5) flow.screenFrames += s.framesDecoded ?? 0
        if (line > 5) flow.frames += s.framesDecoded ?? 0
        if (line > 5) flow.width = Math.max(flow.width, s.frameWidth ?? 0)
        flow.lost += s.nackCount ?? 0
        flow.resent += s.retransmittedPacketsReceived ?? 0
      }
    }
    return flow
  })

/** What each stream brought so far. A browser may drop a stream and start a new one from zero. */
const streams = (page: Page, what: 'audioPackets' | 'frames'): Promise<Record<string, number>> =>
  page.evaluate(async (what) => {
    const found: Record<string, number> = {}
    for (const [n, p] of (window as unknown as { peers: RTCPeerConnection[] }).peers.entries()) {
      const lines = p.getTransceivers()
      if (p.connectionState !== 'connected' || lines[0].direction !== 'recvonly') continue
      for (const s of (await p.getStats()).values()) {
        if (s.type !== 'inbound-rtp') continue
        const line = lines.findIndex((t) => t.mid === s.mid)
        if (what === 'audioPackets' ? line < 5 : line > 5) found[`${n} ${s.id}`] = what === 'audioPackets' ? s.packetsReceived : (s.framesDecoded ?? 0)
      }
    }
    return found
  }, what)

/** Nothing more arrives on any stream, once packets already on their way are in. */
export async function stopped(page: Page, what: 'audioPackets' | 'frames') {
  await page.waitForTimeout(700)
  const before = await streams(page, what)
  await page.waitForTimeout(1500)
  const after = await streams(page, what)
  expect(Object.entries(after).filter(([id, n]) => n > (before[id] ?? 0))).toEqual([])
}

/** Send from a page as a tampered browser could: straight into its connection, past our buttons. */
export const cheat = (page: Page, line: number, kind: 'audio' | 'video') =>
  page.evaluate(async ({ line, kind }) => {
    const w = window as unknown as { peers: RTCPeerConnection[]; sockets: WebSocket[] }
    const pc = w.peers.find((p) => p.connectionState === 'connected' && p.getTransceivers()[0].direction === 'sendonly')!
    const { sender } = pc.getTransceivers()[line]
    const [track] = (await navigator.mediaDevices.getUserMedia({ [kind]: true })).getTracks()
    await sender.replaceTrack(track)
    w.sockets.at(-1)!.send(JSON.stringify({ v: 1, type: 'media_state', data: { audio: true, video: true, screen: false } }))
    const sent = async () => [...(await sender.getStats()).values()].find((s) => s.type === 'outbound-rtp')?.packetsSent ?? 0
    const before = await sent()
    for (let i = 0; i < 50 && (await sent()) - before < 60; i++) await new Promise((r) => setTimeout(r, 100)) // an encoder takes a moment to start
    return (await sent()) - before
  }, { line, kind })

/** Passes when the number grows: old packets do not count. */
export async function flowing(page: Page, what: keyof Flow) {
  const before = (await receiving(page))[what]
  await expect.poll(async () => (await receiving(page))[what], { timeout: 15_000 }).toBeGreaterThan(before)
}

export const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()

/** Passes UDP between one browser and the server, losing some of it. */
export async function badNetwork(loss: number) {
  const front = createSocket('udp4')
  const back = new Map<number, Socket>()
  const net = { port: 0, cut: false, dropped: 0, droppedUp: 0, bitsPerSecond: Infinity, close: () => [front, ...back.values()].forEach((s) => s.close()) }
  const passes = () => {
    const ok = !net.cut && Math.random() >= loss
    if (!ok) net.dropped++
    return ok
  }
  front.on('message', (data, from) => {
    let server = back.get(from.port)
    if (!server) {
      server = createSocket('udp4')
      let free = 0 // when the narrow line is done with everything before
      server.on('message', (reply) => {
        const now = performance.now()
        const wait = Math.max(0, free - now)
        if (!passes() || wait > 300) return // a queue of 300 ms, and then it overflows
        free = now + wait + (reply.length * 8000) / net.bitsPerSecond
        if (net.bitsPerSecond === Infinity) front.send(reply, from.port, from.address)
        else setTimeout(() => front.send(reply, from.port, from.address, () => {}), free - now)
      })
      back.set(from.port, server)
    }
    if (passes()) server.send(data, 40001, '127.0.0.1')
    else net.droppedUp++
  })
  await new Promise<void>((ready) => front.bind(0, ready))
  net.port = front.address().port
  return net
}

/** Packets this browser sent again because the server missed them. */
export const resentBy = (page: Page): Promise<number> =>
  page.evaluate(async () => {
    let n = 0
    for (const p of (window as unknown as { peers: RTCPeerConnection[] }).peers)
      for (const s of (await p.getStats()).values()) if (s.type === 'outbound-rtp') n += s.retransmittedPacketsSent ?? 0
    return n
  })
