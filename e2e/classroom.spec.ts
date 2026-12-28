import { execFileSync } from 'node:child_process'
import { expect, test, type Browser, type Page } from '@playwright/test'

type Demo = Record<'password' | 'trainer1' | 'student1' | 'student2' | 'trainer_page' | 'student_page', string>

/** People and a new class, in the containers' own database. */
function demo(): Demo {
  const out = execFileSync('docker', ['exec', 'academia-local-django-1', 'python', 'manage.py', 'live_demo'], { encoding: 'utf8' })
  return JSON.parse(out.trim().split('\n').at(-1)!)
}

/** A separate browser profile, signed in as one person, that remembers its WebRTC connections. */
async function person(browser: Browser, email: string, password: string): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
  await page.addInitScript(() => {
    const w = window as unknown as { peers: RTCPeerConnection[]; sockets: WebSocket[] }
    w.peers = []
    w.sockets = []
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(c?: RTCConfiguration) {
        super(c)
        w.peers.push(this)
      }
    }
    window.WebSocket = class extends WebSocket {
      constructor(u: string | URL, p?: string | string[]) {
        super(u, p)
        if (String(u).includes('/rt/ws')) w.sockets.push(this)
      }
    }
  })
  await page.goto('/login')
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel(/password/i).first().fill(password)
  await page.getByRole('button', { name: /sign in|log in/i }).click()
  await expect(page).not.toHaveURL(/login/)
  return page
}

type Flow = { peers: number; frames: number; screenFrames: number; loudness: number; width: number }

/** What this browser is really receiving. Line 0 is sound, 1 the camera, 2 the screen. */
const receiving = (page: Page): Promise<Flow> =>
  page.evaluate(async () => {
    const live = (window as unknown as { peers: RTCPeerConnection[] }).peers.filter((p) => p.connectionState === 'connected')
    const flow = { peers: live.length, frames: 0, screenFrames: 0, loudness: 0, width: 0 }
    for (const p of live) {
      const lines = p.getTransceivers()
      for (const s of (await p.getStats()).values()) {
        if (s.type !== 'inbound-rtp') continue
        const line = lines.findIndex((t) => t.mid === s.mid)
        if (line === 0) flow.loudness += s.totalAudioEnergy ?? 0
        if (line === 1) [flow.frames, flow.width] = [flow.frames + (s.framesDecoded ?? 0), s.frameWidth ?? flow.width]
        if (line === 2) flow.screenFrames += s.framesDecoded ?? 0
      }
    }
    return flow
  })

/** Passes when the number grows: old packets do not count. */
async function flowing(page: Page, what: keyof Flow) {
  const before = (await receiving(page))[what]
  await expect.poll(async () => (await receiving(page))[what], { timeout: 15_000 }).toBeGreaterThan(before)
}

const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()

test('a teacher and students see and hear each other', async ({ browser }) => {
  const d = demo()
  const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password)])
  await Promise.all([teacher.goto(d.trainer_page), student.goto(d.student_page)])
  await expect(student.getByRole('button', { name: 'Join live class' })).toHaveCount(0)

  await test.step('both join', async () => {
    await press(teacher, /start live class/i)
    await press(teacher, 'Join live class')
    await expect(teacher.getByText('1 in class')).toBeVisible()
    await student.reload()
    await press(student, 'Join live class')
    await expect(teacher.getByText('2 in class')).toBeVisible()
    await expect(student.getByRole('button', { name: 'Share screen' })).toHaveCount(0)
  })

  await test.step('teacher sound and picture reach the student', async () => {
    await press(teacher, 'Turn microphone on')
    await press(teacher, 'Turn camera on')
    await flowing(student, 'frames')
    await flowing(student, 'loudness')
    await expect.poll(() => student.locator('video').first().evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0)
  })

  await test.step('student sound and picture reach the teacher', async () => {
    await press(student, 'Turn microphone on')
    await press(student, 'Turn camera on')
    await flowing(teacher, 'frames')
    await flowing(teacher, 'loudness')
  })

  await test.step('screen sharing starts and stops', async () => {
    await press(teacher, 'Share screen')
    await flowing(student, 'screenFrames')
    await expect(student.getByRole('figure', { name: /’s screen/ })).toBeVisible()
    if (process.env.SHOTS) await student.screenshot({ path: `${process.env.SHOTS}/student.png`, fullPage: true })
    await press(teacher, 'Stop sharing')
    await expect(student.getByRole('figure', { name: /’s screen/ })).toHaveCount(0)
  })

  await test.step('raised hand and mute', async () => {
    await press(student, 'Raise hand')
    await expect(teacher.getByText('Hand raised')).toBeVisible()
    await press(teacher, /^Lower .*hand$/)
    await expect(student.getByRole('button', { name: 'Raise hand' })).toBeVisible()
    await press(teacher, /^Mute /)
    await expect(student.getByText(/The teacher muted you/)).toBeVisible()
    await expect(student.getByRole('button', { name: 'Turn microphone on' })).toBeVisible()
    await student.waitForTimeout(500)
    const quiet = (await receiving(teacher)).loudness
    await teacher.waitForTimeout(1500)
    expect((await receiving(teacher)).loudness - quiet).toBeLessThan(0.0001)
  })

  await test.step('a lost signaling connection does not interrupt the picture', async () => {
    const before = await student.evaluate(() => (window as unknown as { peers: unknown[] }).peers.length)
    await student.evaluate(() => (window as unknown as { sockets: WebSocket[] }).sockets.at(-1)!.close(3000))
    await expect(student.getByText('Connection lost. Reconnecting…')).toBeVisible()
    await expect(student.getByText('Live', { exact: true })).toBeVisible()
    await flowing(student, 'frames')
    expect(await student.evaluate(() => (window as unknown as { peers: unknown[] }).peers.length)).toBe(before)
  })

  await test.step('a second student joins the same class', async () => {
    const other = await person(browser, d.student2, d.password)
    await other.goto(d.student_page)
    await press(other, 'Join live class')
    await expect.poll(async () => (await receiving(other)).peers).toBe(2)
    await flowing(other, 'frames')
    if (process.env.SHOTS) await teacher.screenshot({ path: `${process.env.SHOTS}/teacher.png`, fullPage: true })
    await other.context().close() // a closed browser, not a polite goodbye
    await expect(teacher.getByText('2 in class')).toBeVisible({ timeout: 30_000 })
  })

  await test.step('reloading and leaving', async () => {
    await student.reload()
    await press(student, 'Join live class')
    await flowing(student, 'frames')
    await press(student, 'Leave')
    await expect(student.getByText('You left the class.')).toBeVisible()
    await expect(teacher.getByText('1 in class')).toBeVisible()
    await press(student, 'Join again')
    await flowing(student, 'frames')
  })

  await test.step('ending the class', async () => {
    await press(teacher, 'End live class')
    await expect(student.getByRole('region', { name: 'Live class' })).toHaveCount(0)
    await expect(student.getByText(/This live class has ended/)).toBeVisible()
  })
})
