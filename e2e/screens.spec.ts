import { expect, test, type Page } from '@playwright/test'
import { demo, flowing, person, press } from './helpers'

const shot = (page: Page, name: string) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
const write = async (page: Page, text: string) => {
  await page.getByLabel('Message to everyone').fill(text)
  await page.getByLabel('Message to everyone').press('Enter')
}
const chat = (page: Page) => page.getByRole('log', { name: 'Chat messages' })
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('chat, mute all and the classroom on a phone', async ({ browser }) => {
  const d = demo()
  const [teacher, student, phone] = await Promise.all([d.trainer1, d.student1, d.student2].map((email) => person(browser, email, d.password)))
  await phone.setViewportSize({ width: 390, height: 780 })
  await teacher.goto(d.trainer_page)
  await press(teacher, /start live class/i)
  await press(teacher, 'Join live class')
  await expect(teacher.getByText('1 in class')).toBeVisible()
  // The page brings the whole classroom into view, below the site's own menus.
  const place = await teacher.getByRole('region', { name: 'Live class' }).boundingBox()
  expect(place!.y).toBeGreaterThan(117)
  expect(place!.y + place!.height).toBeLessThanOrEqual(900)
  await press(teacher, 'Turn camera on')
  await Promise.all([student.goto(d.student_page), phone.goto(d.student_page)])
  await press(student, 'Join live class')
  await expect(teacher.getByText('2 in class')).toBeVisible()

  await test.step('chat reaches everyone, as plain text, and those who come later', async () => {
    await write(student, 'Is <b>this</b> on?')
    await expect(chat(student)).toContainText('Is <b>this</b> on?')
    await expect(teacher.getByRole('button', { name: /^Chat 1/ })).toBeVisible()
    await press(teacher, /^Chat/)
    await write(teacher, 'Yes, welcome!')
    await expect(chat(student)).toContainText('Yes, welcome!')
    await press(phone, 'Join live class')
    await expect(phone.getByRole('button', { name: 'Chat', exact: true })).toBeVisible() // old messages are not news
    await press(phone, 'Chat')
    await expect(chat(phone)).toContainText('Yes, welcome!')
    await shot(phone, 'phone-chat')
    await press(phone, 'Close panel')
    await expect(phone.getByRole('timer')).toHaveText(/^\d:\d\d/)
  })

  await test.step('mute all, also for someone who comes back', async () => {
    await press(teacher, /^People/)
    await press(teacher, 'Mute all')
    for (const page of [student, phone]) await expect(page.getByRole('button', { name: 'Turn microphone on' })).toBeDisabled()
    await student.reload()
    await press(student, 'Join live class')
    await expect(student.getByRole('button', { name: 'Turn microphone on' })).toBeDisabled()
    await press(teacher, 'Let all speak')
    await expect(student.getByRole('button', { name: 'Turn microphone on' })).toBeEnabled()
  })

  await test.step('the picture and buttons fit', async () => {
    await flowing(phone, 'frames')
    expect(await sideways(phone)).toBe(0)
    for (const name of ['Turn microphone on', 'Raise hand', 'Leave']) await expect(phone.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 })
    await shot(phone, 'phone')
    await press(phone, 'Raise hand')
    await expect(teacher.getByRole('button', { name: /^People 1/ })).toBeVisible()
    await shot(teacher, 'teacher')
    await student.setViewportSize({ width: 820, height: 1180 })
    await shot(student, 'tablet')
    await student.setViewportSize({ width: 1280, height: 900 })
    await press(teacher, 'Share screen')
    await flowing(student, 'screenFrames')
    await press(student, 'Full screen')
    await expect(student.getByRole('button', { name: 'Leave full screen' })).toBeVisible()
    await shot(student, 'full-screen')
    await press(student, 'Leave full screen')
    await expect(student.getByRole('button', { name: 'Full screen', exact: true })).toBeVisible()
  })

  await test.step('messages are kept after the room is empty', async () => {
    await phone.waitForTimeout(2500) // they are saved every two seconds
    for (const page of [student, phone, teacher]) await press(page, 'Leave')
    await press(student, 'Join again')
    await expect(chat(student)).not.toContainText('welcome')
    await press(student, 'Earlier messages')
    await expect(chat(student)).toContainText('Yes, welcome!')
    await expect(chat(student)).toContainText('This is the start of the chat.')
  })
})
