import { expect, test, type APIRequestContext } from '@playwright/test'
import { demo, person, press } from './helpers'

/** Calls the API as one person, beside their browser. */
async function apiAs(request: APIRequestContext, email: string, password: string) {
  const login = await request.post('/api/v1/auth/login/', { data: { email, password } })
  const headers = { Authorization: `Bearer ${(await login.json()).access}` }
  return (path: string) => request.post(`/api/v1${path}`, { headers })
}

test('a removed student is put out at once, and stays out until let back', async ({ browser, playwright, baseURL }) => {
  const d = demo()
  const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password)])
  await teacher.goto(d.trainer_page)
  await press(teacher, /start live class/i)
  await press(teacher, 'Join live class')
  await expect(teacher.getByText('1 in class')).toBeVisible()
  await student.goto(d.student_page)
  await press(student, 'Join live class')
  await expect(teacher.getByText('2 in class')).toBeVisible()

  const id = d.trainer_page.split('/').at(-1)!
  const [asTeacher, asStudent] = await Promise.all(
    [d.trainer1, d.student1].map(async (email) => apiAs(await playwright.request.newContext({ baseURL }), email, d.password)),
  )
  const { ticket } = await (await asStudent(`/learn/live-classes/${id}/join/`)).json()
  const member = JSON.parse(Buffer.from(ticket.split('.')[1], 'base64url').toString()).sub

  const started = Date.now()
  expect((await asTeacher(`/live-classes/${id}/participants/${member}/remove/`)).status()).toBe(200)
  await expect(teacher.getByText('1 in class')).toBeVisible({ timeout: 10_000 })
  console.log(`out after ${Date.now() - started} ms`)
  await expect(student.getByText('You no longer have access to this class.')).toBeVisible()
  expect((await asStudent(`/learn/live-classes/${id}/join/`)).status()).toBe(403)

  expect((await asTeacher(`/live-classes/${id}/participants/${member}/let-back/`)).status()).toBe(200)
  await press(student, 'Join again')
  await expect(teacher.getByText('2 in class')).toBeVisible()
})
