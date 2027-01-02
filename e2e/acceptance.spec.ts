import { execFileSync } from 'node:child_process'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { badNetwork, cheat, demo, flowing, person, press, receiving, stopped } from './helpers'

// The 23 checks of docs/liveclass/LOCAL_TEST_REPORT.md, in one lesson from sign-in to an empty room.
// FULL_CLASS=1 also runs a class for its whole 40 minutes.

const python = (code: string) => {
  const out = execFileSync('docker', ['exec', 'academia-local-django-1', 'python', 'manage.py', 'shell', '-v0', '-c', code], { encoding: 'utf8' })
  return JSON.parse(out.trim().split('\n').at(-1)!)
}

/** Someone in the same academy without the course, and a running class in another academy. */
const strangers = (password: string): { email: string; elsewhere: string } =>
  python(`
import json, secrets
from django.utils import timezone
from common.context import tenant_context
from courses import services as courses
from courses.models import Course, Lesson, Subject
from home_auth.models import User
from live.management.commands.live_demo import Command
from live.models import LiveClass
from tenants.models import Academy, PlatformPlan
from tenants.services import onboard_academy
a = Academy.objects.get(slug='live-demo')
with tenant_context(a.pk):
    who = Command().person(a, 'student', 9, '${password}')
b = Academy.objects.filter(slug='live-demo-other').first()
if not b:
    onboard_academy(actor=User.objects.get(email='owner@live-demo.test'), academy=Academy(name='Other academy', slug='live-demo-other', state='32'), plan_price=PlatformPlan.objects.get(code='growth').prices.get(months=1), trial_days=30, admin_name='Other Admin', admin_email='admin@live-demo-other.test')
    b = Academy.objects.get(slug='live-demo-other')
with tenant_context(b.pk):
    c = Course.objects.filter(title='Other course').first()
    if not c:
        c = Course.objects.create(academy=b, title='Other course', status='published')
        courses.add_item(Lesson, courses.add_item(Subject, c, title='S'), title='L')
    lesson = Lesson.objects.filter(subject__course=c).first()
    now = timezone.now()
    LiveClass.objects.filter(course=c).update(status='ended', started_at=now, ended_at=now)
    x = LiveClass.objects.create(academy=b, course=c, lesson=lesson, title='Elsewhere', status='live', room_name=secrets.token_hex(8), scheduled_at=now, started_at=now)
print(json.dumps({'email': who.user.email, 'elsewhere': str(x.public_id)}))
`)

/** Everything the database says about one class that must agree. An empty list is good. */
const contradictions = (id: string): string[] =>
  python(`
import json
from django.conf import settings
from pathlib import Path
from live.models import LiveAttendance, LiveClass
from liveclass.models import AttendanceSession, ClassRecording, LiveClassEvent, LiveClassParticipant, RecordingJob, RoomConnection
lc = LiveClass.objects.all_tenants().get(public_id='${id}')
bad = []
def check(ok, what):
    if not ok: bad.append(what)
check(lc.status == 'ended' and lc.started_at and lc.ended_at and lc.started_at < lc.ended_at, 'class times')
people = LiveClassParticipant.objects.all_tenants().filter(live_class=lc)
stays = AttendanceSession.objects.all_tenants().filter(participant__live_class=lc)
links = RoomConnection.objects.all_tenants().filter(participant__live_class=lc)
check(people.filter(role='host').count() == 1, 'one teacher')
check(people.count() == people.values('membership').distinct().count(), 'a person twice')
check(stays.exists() and links.exists(), 'nothing measured')
check(not stays.filter(left_at=None).exists(), 'open stays')
check(not links.filter(disconnected_at=None).exists(), 'open connections')
for s in stays:
    check(s.joined_at <= s.left_at, 'stay backwards')
    check(s.duration_seconds <= (s.left_at - s.joined_at).total_seconds() + 1, 'stay longer than its times')
    check(s.left_at <= lc.ended_at, 'stay after the end')
for p in people.filter(role='student'):
    total = LiveAttendance.objects.all_tenants().get(live_class=lc, enrollment__student=p.membership_id)
    check(abs(total.duration_seconds - sum(s.duration_seconds for s in stays.filter(participant=p))) <= 1, 'total is not the sum of stays')
    check(total.status in ('present', 'left_early') and total.left_at, 'attendance not closed')
recs = ClassRecording.objects.all_tenants().filter(live_class=lc)
for r in recs:
    check(r.status == 'ready' and r.completed_at and r.duration_seconds > 0 and not r.error, 'recording not finished')
    f = Path(settings.MEDIA_ROOT) / r.file_path
    check(f.exists() and f.stat().st_size == r.file_size, 'file and database differ')
    check(r.material_id and r.material.ready, 'recording is not a material')
    check(RecordingJob.objects.all_tenants().filter(recording=r, status='done').count() == 1, 'one finished job')
for model in (people, stays, links, recs, LiveClassEvent.objects.all_tenants().filter(live_class=lc)):
    check(not model.exclude(academy_id=lc.academy_id).exists(), 'row in another academy')
print(json.dumps(sorted(set(bad))))
`)

const signIn = async (request: APIRequestContext, email: string, password: string) => {
  const res = await request.post('/api/v1/auth/login/', { data: { email, password } })
  return { Authorization: `Bearer ${(await res.json()).access}` }
}

/** What the live class server answers to a first message, as any program could send it. */
const knock = (page: Page, message: unknown, then?: unknown): Promise<{ code: number; got: string[] }> =>
  page.evaluate(
    ([message, then]) =>
      new Promise((done) => {
        const got: string[] = []
        const ws = new WebSocket(`${location.origin.replace('http', 'ws')}/rt/ws`)
        ws.onopen = () => {
          ws.send(JSON.stringify(message))
          if (then) setTimeout(() => ws.send(JSON.stringify(then)), 500)
        }
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data)
          got.push(m.type === 'error' ? m.data.code : m.type)
          if (then && m.type === 'error') ws.close()
        }
        ws.onclose = (e) => done({ code: e.code, got })
        setTimeout(() => ws.close(), 8000)
      }),
    [message, then],
  )

const recordings = (page: Page) => page.getByRole('region', { name: 'Recordings' })

test('all 23 acceptance checks', async ({ browser, request }) => {
  test.setTimeout(200_000)
  const d = demo()
  const other = strangers(d.password)
  const course = d.trainer_page.split('/')[2]
  const net = await badNetwork(0)
  let id = ''
  const title = `Acceptance class ${Date.now()}`

  const [teacher, student] = await test.step('1 and 2. teacher and student sign in, and a wrong password does not', async () => {
    expect((await request.post('/api/v1/auth/login/', { data: { email: d.trainer1, password: 'wrong' } })).ok()).toBe(false)
    return Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password, net.port)])
  })
  const asTeacher = await signIn(request, d.trainer1, d.password)
  const asStudent = await signIn(request, d.student1, d.password)

  await test.step('3. the teacher schedules a class, and the student sees it', async () => {
    await teacher.goto(`/courses/${course}?tab=live`)
    await press(teacher, /Schedule live class/)
    const form = teacher.getByRole('dialog')
    await expect(form.getByLabel(/Duration/)).toHaveValue('40')
    await form.getByLabel('Lesson').click()
    await form.getByRole('option').first().click()
    await form.getByLabel(/^Title/).fill(title)
    const answer = teacher.waitForResponse((r) => r.url().endsWith('/live-classes/') && r.request().method() === 'POST')
    await form.getByRole('button', { name: 'Schedule live class' }).click()
    id = (await (await answer).json()).id
    await student.goto(`/learn/${course}/live`)
    await expect(student.getByRole('article').filter({ hasText: title })).toContainText('Upcoming')
  })

  await test.step('4 and 5. the teacher starts it and the student joins', async () => {
    await teacher.goto(`/courses/${course}/live/${id}`)
    await student.goto(`/learn/${course}/live/${id}`)
    await expect(student.getByRole('button', { name: 'Join live class' })).toHaveCount(0) // not before the start
    await press(teacher, /start live class/i)
    await press(teacher, 'Join live class')
    await student.reload()
    await press(student, 'Join live class')
    await expect(teacher.getByText('2 in class')).toBeVisible()
  })

  await test.step('6 and 7. picture and sound, both ways', async () => {
    await press(teacher, 'Turn microphone on')
    await press(teacher, 'Turn camera on')
    await press(student, 'Turn microphone on')
    await press(teacher, /^Allow .*camera$/)
    await press(student, 'Turn camera on')
    for (const page of [teacher, student]) {
      await flowing(page, 'frames')
      await flowing(page, 'loudness')
    }
  })

  await test.step('15. recording starts, and the student is told', async () => {
    await press(teacher, 'Start recording')
    await expect(student.getByRole('status').filter({ hasText: /^\s*Recording$/ })).toBeVisible()
  })

  await test.step('8. screen sharing', async () => {
    await press(teacher, 'Share screen')
    await flowing(student, 'screenFrames')
    await press(teacher, 'Stop sharing')
    await expect(student.getByRole('figure', { name: /’s screen/ })).toHaveCount(0)
  })

  await test.step('9. chat, both ways', async () => {
    for (const page of [teacher, student]) if (!(await page.getByRole('log', { name: 'Chat messages' }).isVisible())) await press(page, /^Chat/)
    for (const [from, to, text] of [[teacher, student, 'Good morning'], [student, teacher, 'Good morning, teacher']] as const) {
      await from.getByLabel('Message to everyone').fill(text)
      await from.getByLabel('Message to everyone').press('Enter')
      await expect(to.getByRole('log', { name: 'Chat messages' })).toContainText(text)
    }
    await press(teacher, /^People/)
  })

  await test.step('10 and 11. raised hand, and the teacher mutes', async () => {
    await press(student, 'Raise hand')
    await expect(teacher.getByText('Hand raised')).toBeVisible()
    await press(teacher, /^Mute (?!all)/)
    await expect(student.getByText(/The teacher muted you/)).toBeVisible()
    expect(await cheat(student, 0, 'audio')).toBeGreaterThan(20) // sent all the same
    await stopped(teacher, 'audioPackets')
  })

  await test.step('12 and 13. the network goes away and comes back; then a new browser session', async () => {
    net.cut = true
    await student.evaluate(() => (window as unknown as { sockets: WebSocket[] }).sockets.at(-1)!.close(3000))
    await student.waitForTimeout(4000)
    net.cut = false
    await flowing(student, 'frames')
    await student.reload()
    await expect(teacher.getByText('1 in class')).toBeVisible({ timeout: 30_000 })
    await press(student, 'Join live class')
    await flowing(student, 'frames')
    await expect(teacher.getByText('2 in class')).toBeVisible()
  })

  await test.step('16 to 18. recording stops, becomes an MP4 and plays', async () => {
    await press(teacher, 'Stop recording')
    await expect(recordings(teacher).getByText('Ready')).toBeVisible({ timeout: 60_000 })
    await press(teacher, 'Watch')
    const video = teacher.locator('dialog video')
    await video.evaluate((v: HTMLVideoElement) => ((v.muted = true), v.play()))
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(1)
    await teacher.keyboard.press('Escape')
  })

  await test.step('19. the clock runs to 40 minutes', async () => {
    await expect(student.getByText('of 40 min')).toBeVisible()
  })

  await test.step('20. people without access', async () => {
    const join = (path: string, headers?: Record<string, string>) => request.post(`/api/v1/${path}/`, { headers }).then((r) => r.status())
    const outsider = await signIn(request, other.email, d.password)
    expect(await join(`learn/live-classes/${id}/join`)).toBe(401) // not signed in
    expect([403, 404]).toContain(await join(`learn/live-classes/${id}/join`, outsider)) // not enrolled
    for (const what of ['join', 'start', 'end', 'extend', 'recordings/start']) expect([403, 404], what).toContain(await join(`live-classes/${id}/${what}`, asStudent)) // not the teacher
    for (const what of ['participants', 'attendance', 'recordings']) expect([403, 404], what).toContain((await request.get(`/api/v1/live-classes/${id}/${what}/`, { headers: asStudent })).status())
    const page = await person(browser, other.email, d.password)
    await page.goto(`/learn/${course}/live/${id}`)
    await expect(page.getByRole('button', { name: 'Join live class' })).toHaveCount(0)
    await page.context().close()
  })

  await test.step('21. rooms that are not yours, and forged ways in', async () => {
    const join = (path: string, headers: Record<string, string>) => request.post(`/api/v1/${path}/`, { headers })
    expect((await join(`live-classes/${other.elsewhere}/join`, asTeacher)).status()).toBe(404) // another academy
    expect((await join(`learn/live-classes/${other.elsewhere}/join`, asStudent)).status()).toBe(404)
    const hello = (ticket: string) => ({ v: 1, type: 'join_room', data: { ticket } })
    const { ticket } = await (await join(`learn/live-classes/${id}/join`, await signIn(request, d.student2, d.password))).json()
    const [head, body, signature] = ticket.split('.')
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString())
    const forged = [head, Buffer.from(JSON.stringify({ ...claims, role: 'host' })).toString('base64url'), signature].join('.')
    for (const message of [hello(''), hello(forged), { v: 1, type: 'chat', data: { text: 'hello' } }]) {
      const { code, got } = await knock(student, message)
      expect(got).not.toContain('room_state')
      expect(code).toBe(4001)
    }
    // A real student ticket works once, and gives no teacher's powers.
    const inside = await knock(student, hello(ticket), { v: 1, type: 'allow_all', data: { audio: false } })
    expect(inside.got[0]).toBe('room_state')
    expect(inside.got).toContain('not_allowed')
    expect((await knock(student, hello(ticket))).got).not.toContain('room_state')
  })

  await test.step('22. the teacher ends the class for everyone', async () => {
    await press(teacher, 'End class')
    await press(teacher, 'End for everyone')
    await expect(student.getByRole('region', { name: 'Live class' })).toHaveCount(0)
    expect((await request.post(`/api/v1/learn/live-classes/${id}/join/`, { headers: asStudent })).status()).toBe(409)
  })

  await test.step('14. attendance: two stays, and the student sees the recording', async () => {
    const row = teacher.getByRole('region', { name: 'Attendance' }).getByRole('row').filter({ hasText: d.student1 })
    await expect(row.getByRole('button', { name: /^Times/ })).toHaveText('2', { timeout: 15_000 })
    await student.reload()
    await expect(student.getByRole('heading', { name: 'Class recording' })).toBeVisible()
  })

  await test.step('23. the database agrees with itself', async () => {
    await expect.poll(() => contradictions(id), { timeout: 20_000 }).toEqual([])
  })
  net.close()
})

test('a class of the whole 40 minutes', async ({ browser, request }) => {
  test.skip(!process.env.FULL_CLASS, 'Takes 43 minutes. Run it with FULL_CLASS=1')
  test.setTimeout(50 * 60_000)
  const d = demo()
  const id = d.trainer_page.split('/').at(-1)!
  const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password)])
  await teacher.goto(d.trainer_page)
  await press(teacher, /start live class/i)
  await press(teacher, 'Join live class')
  await student.goto(d.student_page)
  await press(student, 'Join live class')
  await press(teacher, 'Turn microphone on')
  await press(teacher, 'Turn camera on')
  await press(student, 'Turn microphone on')
  await flowing(student, 'frames')
  await press(teacher, 'Start recording')
  const started = Date.now()
  let last = await receiving(student)
  let worst = Infinity
  const ending = student.getByText(/This class ends in/)
  for (let minute = 1; minute <= 34; minute++) {
    await student.waitForTimeout(started + minute * 60_000 - Date.now())
    const now = await receiving(student)
    worst = Math.min(worst, (now.frames - last.frames) / 60)
    if (minute % 5 === 0) console.log(`minute ${minute}: ${((now.frames - last.frames) / 60).toFixed(1)} pictures a second, ${now.audioPackets - last.audioPackets} sound packets`)
    last = now
    await flowing(teacher, 'loudness')
    expect(await ending.count()).toBe(0) // no warning yet
  }
  console.log(`lowest: ${worst.toFixed(1)} pictures a second`)
  expect(worst).toBeGreaterThan(10)
  await expect(ending).toBeVisible({ timeout: 90_000 }) // five minutes before
  await expect(student.getByText(/Ended/).first()).toBeVisible({ timeout: 6 * 60_000 })
  await expect(teacher.getByRole('region', { name: 'Live class' })).toHaveCount(0)

  const headers = await signIn(request, d.trainer1, d.password)
  const lc = await (await request.get(`/api/v1/live-classes/${id}/`, { headers })).json()
  const seconds = (Date.parse(lc.ended_at) - Date.parse(lc.started_at)) / 1000
  console.log(`the class lasted ${seconds} seconds`)
  expect(seconds).toBeGreaterThanOrEqual(2400)
  expect(seconds).toBeLessThan(2404)
  await expect(recordings(teacher).getByText('Ready')).toBeVisible({ timeout: 6 * 60_000 })
  const { results } = await (await request.get(`/api/v1/live-classes/${id}/recordings/`, { headers })).json()
  console.log('recording:', JSON.stringify(results[0]))
  expect(results[0].duration_seconds).toBeGreaterThan(2340)
  await expect.poll(() => contradictions(id), { timeout: 20_000 }).toEqual([])
})
