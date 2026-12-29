import { expect, test } from '@playwright/test'
import { demo, flowing, person, press } from './helpers'

/** The classroom as the mobile app shows it. A few lines here stand in for the app. */
test('a student takes part inside the mobile app', async ({ browser, request }) => {
  const d = demo()
  const teacher = await person(browser, d.trainer1, d.password)
  await teacher.goto(d.trainer_page)
  await press(teacher, /start live class/i)
  await press(teacher, 'Join live class')

  const { access } = await (await request.post('/api/v1/auth/login/', { data: { email: d.student1, password: d.password } })).json()
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true })
  const phone = await context.newPage()
  const page = `/app/live/${d.student_page.split('/').at(-1)}`

  await phone.goto(page)
  await expect(phone.getByText(/Open this class in the B Academia app/)).toBeVisible() // an ordinary browser

  await phone.addInitScript((token) => {
    const w = window as unknown as { said: { type: string; message?: string }[]; allowed: boolean; peers: RTCPeerConnection[]; ReactNativeWebView: object }
    w.said = []
    w.peers = []
    w.allowed = false
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(c?: RTCConfiguration) {
        super(c)
        w.peers.push(this)
      }
    }
    w.ReactNativeWebView = {
      postMessage(text: string) {
        const m = JSON.parse(text)
        w.said.push(m)
        // The first token is an old one, so the page must ask for a fresh one.
        if (m.type === 'token') setTimeout(() => dispatchEvent(new CustomEvent('academia-token', { detail: { id: m.id, token: m.fresh ? token : 'old' } })), 50)
        if (m.type === 'allow') setTimeout(() => dispatchEvent(new CustomEvent('academia-allow', { detail: { id: m.id, isAllowed: w.allowed } })), 50)
      },
    }
  }, access)
  await phone.goto(page)
  await expect(teacher.getByText('2 in class')).toBeVisible()
  await press(teacher, 'Turn microphone on')
  await press(teacher, 'Turn camera on')
  await flowing(phone, 'frames')
  await flowing(phone, 'audioPackets')
  await press(phone, 'Turn microphone on')
  await expect(phone.getByText(/in your phone’s settings/)).toBeVisible() // the student said no
  await phone.evaluate(() => void ((window as unknown as { allowed: boolean }).allowed = true))
  await press(phone, 'Turn microphone on')
  await flowing(teacher, 'loudness')
  await flowing(phone, 'loudness')
  await press(phone, 'Raise hand')
  await expect(teacher.getByText('Hand raised')).toBeVisible()
  await phone.getByRole('button', { name: /^Chat/ }).click()
  await phone.getByRole('textbox').fill('Hello from the app')
  await phone.keyboard.press('Enter')
  await teacher.getByRole('button', { name: /^Chat/ }).click()
  await expect(teacher.getByText('Hello from the app')).toBeVisible()
  await press(phone, 'Close panel')
  await expect(phone.getByRole('button', { name: /full screen/i })).toHaveCount(0)
  expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (process.env.SHOTS) await phone.screenshot({ path: `${process.env.SHOTS}/app.png` })

  await press(teacher, 'End class')
  await press(teacher, 'End for everyone')
  await expect.poll(() => phone.evaluate(() => (window as unknown as { said: { type: string }[] }).said.at(-1))).toMatchObject({ type: 'ended', message: 'The teacher ended this class.' })
})
