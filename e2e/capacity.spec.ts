import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { expect, test, type Page } from '@playwright/test'
import { demo, flowing, person, press } from './helpers'

// What a real browser sees in a class that is filled with synthetic people (realtime/cmd/loadtest).
// The class page is the ordinary one; only its live class server is the load test's own.
// Takes minutes and most of the computer, so it runs only when asked:
//
//     cd realtime && go build -o bin/ ./cmd/realtime ./cmd/loadtest
//     cd ../web && CAPACITY=10,50,101 npx playwright test capacity

const sizes = (process.env.CAPACITY ?? '').split(',').filter(Boolean)
test.skip(!sizes.length, 'Set CAPACITY to the class sizes')

async function useLoadServer(page: Page, ticket: string) {
  await page.addInitScript(() => {
    const Before = window.WebSocket
    window.WebSocket = class extends Before {
      constructor(u: string | URL, p?: string | string[]) {
        super(String(u).includes('/rt/ws') ? 'ws://127.0.0.1:7199/rt/ws' : u, p)
      }
    }
  })
  await page.route('**/live-classes/*/join/', async (route) => {
    const answer = await route.fetch()
    await route.fulfill({ response: answer, json: { ...(await answer.json()), ticket } })
  })
}

/** Totals so far, as the browser itself counts them. */
const quality = (page: Page) =>
  page.evaluate(async () => {
    const t = { at: performance.now(), camera: 0, screen: 0, screenWidth: 0, freezes: 0, frozen: 0, samples: 0, concealed: 0, waited: 0, played: 0, trip: 0 }
    for (const p of (window as unknown as { peers: RTCPeerConnection[] }).peers) {
      const lines = p.getTransceivers()
      if (p.connectionState !== 'connected' || lines[0].direction !== 'recvonly') continue
      for (const s of (await p.getStats()).values()) {
        if (s.type === 'candidate-pair' && s.nominated) t.trip = s.currentRoundTripTime * 1000
        if (s.type !== 'inbound-rtp') continue
        const line = lines.findIndex((l) => l.mid === s.mid)
        if (line < 5) {
          t.samples += s.totalSamplesReceived ?? 0
          t.concealed += (s.concealedSamples ?? 0) - (s.silentConcealedSamples ?? 0)
        } else {
          t[line === 5 ? 'screen' : 'camera'] += s.framesDecoded ?? 0
          if (line === 5) t.screenWidth = s.frameWidth ?? 0
          t.freezes += s.freezeCount ?? 0
          t.frozen += s.totalFreezesDuration ?? 0
          t.waited += s.jitterBufferDelay ?? 0
          t.played += s.jitterBufferEmittedCount ?? 0
        }
      }
    }
    return t
  })

for (const size of sizes)
  test(`a real student in a class of ${size}`, async ({ browser }) => {
    test.setTimeout(180_000)
    const load = spawn('../realtime/bin/loadtest', ['-server', '../realtime/bin/realtime', '-browser', '-sizes', size, '-for', '20s', '-settle', '12s'])
    try {
      load.stderr.on('data', (d: Buffer) => console.log(`load test: ${d}`))
      const lines = createInterface(load.stdout)[Symbol.asyncIterator]()
      const next = async () => String((await lines.next()).value)
      const tickets = JSON.parse(await next()) as { teacher: string; student: string }

      const d = demo()
      const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password)])
      await useLoadServer(teacher, tickets.teacher)
      await useLoadServer(student, tickets.student)
      await teacher.goto(d.trainer_page)
      await press(teacher, /start live class/i)
      await press(teacher, 'Join live class')
      await press(teacher, 'Turn microphone on')
      await press(teacher, 'Turn camera on')
      await press(teacher, 'Share screen')
      await student.goto(d.student_page)
      await press(student, 'Join live class')
      await flowing(student, 'frames')
      expect(await next()).toBe('ready')
      await expect(student.getByText(`${size} in class`)).toBeVisible()

      const a = await quality(student)
      await student.waitForTimeout(15_000)
      const b = await quality(student)
      const seconds = (b.at - a.at) / 1000
      console.log(`${size} people:`, {
        'camera, pictures a second': +((b.camera - a.camera) / seconds).toFixed(1),
        'screen, pictures a second': +((b.screen - a.screen) / seconds).toFixed(1),
        'screen width': b.screenWidth,
        freezes: b.freezes - a.freezes,
        'seconds frozen': +(b.frozen - a.frozen).toFixed(2),
        'sound filled in, %': +((100 * (b.concealed - a.concealed)) / Math.max(1, b.samples - a.samples)).toFixed(2),
        'held back to play smoothly, ms': +((1000 * (b.waited - a.waited)) / Math.max(1, b.played - a.played)).toFixed(0),
        'round trip, ms': +b.trip.toFixed(1),
      })
      console.log(await next())
      expect((b.camera - a.camera) / seconds).toBeGreaterThan(10)
    } finally {
      load.kill('SIGINT')
      await new Promise((done) => (load.exitCode === null ? load.once('exit', done) : done(null)))
    }
  })
