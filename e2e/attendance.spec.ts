import { expect, test } from '@playwright/test'
import { demo, person, press } from './helpers'

test('attendance counts each stay, and the reports show it', async ({ browser }) => {
  const d = demo()
  const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password)])
  await teacher.goto(d.trainer_page)
  await press(teacher, /start live class/i)
  await press(teacher, 'Join live class')
  await student.goto(d.student_page) // open, but not in the class
  await expect(student.getByRole('button', { name: 'Join live class' })).toBeVisible()
  const table = teacher.getByRole('region', { name: 'Attendance' })
  const mine = table.getByRole('row').filter({ hasText: d.student1 })
  await press(teacher, 'Refresh')
  await expect(mine).toContainText('Not joined')

  await press(student, 'Join live class')
  await expect(teacher.getByText('2 in class')).toBeVisible()
  await student.waitForTimeout(6000)
  // A lost connection that comes back is the same stay.
  await student.evaluate(() => (window as unknown as { sockets: WebSocket[] }).sockets.at(-1)!.close())
  await expect.poll(() => student.evaluate(() => (window as unknown as { sockets: WebSocket[] }).sockets.at(-1)!.readyState)).toBe(1)
  await press(student, /^Leave/)
  await expect(teacher.getByText('1 in class')).toBeVisible()
  await student.waitForTimeout(3000)
  await press(teacher, 'Refresh')
  await expect(mine).toContainText('Left')
  await student.goto(d.student_page)
  await press(student, 'Join live class')
  await expect(teacher.getByText('2 in class')).toBeVisible()

  await press(teacher, /^End class/)
  await teacher.getByRole('dialog').getByRole('button', { name: /end/i }).click()
  await expect(mine.getByRole('button', { name: /^Times/ })).toHaveText('2', { timeout: 15_000 })
  await expect(mine).toContainText(/Present|Left early/)
  if (process.env.SHOTS) await teacher.screenshot({ path: `${process.env.SHOTS}/class.png`, fullPage: true })
  await mine.getByRole('button', { name: /^Times/ }).click()
  await expect(teacher.getByRole('dialog').getByRole('row')).toHaveCount(3)
  if (process.env.SHOTS) await teacher.screenshot({ path: `${process.env.SHOTS}/stays.png` })

  if (process.env.SHOTS) {
    await teacher.keyboard.press('Escape')
    await teacher.setViewportSize({ width: 390, height: 844 })
    await teacher.waitForTimeout(600)
    await teacher.screenshot({ path: `${process.env.SHOTS}/phone.png`, fullPage: true })
    await teacher.setViewportSize({ width: 1280, height: 900 })
  }

  const course = d.trainer_page.split('/live/')[0]
  await teacher.goto(`${course}?tab=attendance`)
  await expect(teacher.getByRole('row').filter({ hasText: d.student1 })).toBeVisible()
  if (process.env.SHOTS) await teacher.screenshot({ path: `${process.env.SHOTS}/course.png`, fullPage: true })
  await teacher.getByRole('link', { name: 'Attendance' }).first().click()
  await teacher.goto('/attendance')
  await expect(teacher.getByRole('row').nth(1)).toContainText('1')
  if (process.env.SHOTS) await teacher.screenshot({ path: `${process.env.SHOTS}/all.png`, fullPage: true })
  await student.goto('/attendance')
  await expect(student.getByText('You do not have permission to see this.')).toBeVisible()
})
