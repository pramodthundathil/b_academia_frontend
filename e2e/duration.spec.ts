import { expect, test } from '@playwright/test'
import { demo, person, press } from './helpers'

test.setTimeout(150_000)

test('a class warns, can get more time, and ends by itself', async ({ browser, request }) => {
  const d = demo()
  const course = d.trainer_page.split('/')[2]
  const { access } = await (await request.post('/api/v1/auth/login/', { data: { email: d.trainer1, password: d.password } })).json()
  const headers = { Authorization: `Bearer ${access}` }
  const first = d.trainer_page.split('/').at(-1)
  const { topic } = await (await request.get(`/api/v1/live-classes/${first}/`, { headers })).json()
  const shortClass = async () => {
    const res = await request.post('/api/v1/live-classes/', { headers, data: { topic, title: 'One minute', scheduled_at: new Date().toISOString(), duration_minutes: 1 } })
    return (await res.json()).id as string
  }
  const [forgotten, extended] = [await shortClass(), await shortClass()]
  const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password)])
  const enter = async (id: string) => {
    expect((await request.post(`/api/v1/live-classes/${id}/start/`, { headers })).ok()).toBe(true)
    await Promise.all([teacher.goto(`/courses/${course}/live/${id}`), student.goto(`/learn/${course}/live/${id}`)])
    await Promise.all([press(teacher, 'Join live class'), press(student, 'Join live class')])
    await expect(teacher.getByText('2 in class')).toBeVisible()
  }

  await test.step('the teacher adds time', async () => {
    await enter(extended)
    await expect(student.getByText(/This class ends in 0:/)).toBeVisible()
    await expect(student.getByRole('button', { name: /Add 10 minutes/ })).toHaveCount(0)
    if (process.env.SHOTS) await teacher.screenshot({ path: `${process.env.SHOTS}/ending.png` })
    await press(teacher, 'Add 10 minutes (2 left)')
    for (const page of [teacher, student]) {
      await expect(page.getByText('The class was extended by 10 minutes.')).toBeVisible()
      await expect(page.getByText(/This class ends in/)).toHaveCount(0)
      await expect(page.getByText('of 11 min')).toBeVisible()
    }
    const again = () => request.post(`/api/v1/live-classes/${extended}/extend/`, { headers })
    expect((await again()).status()).toBe(200)
    expect((await again()).status()).toBe(409)
    await expect(student.getByText('of 21 min')).toBeVisible()
  })

  await test.step('time runs out', async () => {
    await enter(forgotten)
    await expect(student.getByText(/This class ends in 0:/)).toBeVisible()
    await expect(student.getByText(/Ended/).first()).toBeVisible({ timeout: 70_000 })
    const lc = await (await request.get(`/api/v1/live-classes/${forgotten}/`, { headers })).json()
    expect(lc.status).toBe('ended')
    const seconds = (Date.parse(lc.ended_at) - Date.parse(lc.started_at)) / 1000
    expect(seconds).toBeGreaterThanOrEqual(60)
    expect(seconds).toBeLessThan(63)
    expect((await request.post(`/api/v1/live-classes/${forgotten}/join/`, { headers })).status()).toBe(409)
    const still = await (await request.get(`/api/v1/live-classes/${extended}/`, { headers })).json()
    expect(still.status).toBe('live')
  })
})
