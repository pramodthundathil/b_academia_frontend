import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { demo, person } from './helpers'

/** Classes in every state in the demo course, with an assignment and an exam. */
const FILL = `
import json
from datetime import timedelta
from django.utils import timezone
from common.context import tenant_context
from assignments.models import Assignment
from courses.models import Course, Material, Topic
from exams.models import Exam
from live.models import LiveClass
from tenants.models import Academy
a = Academy.objects.get(slug='live-demo')
with tenant_context(a.pk):
    c = Course.objects.get(title='Demo course')
    t = Topic.objects.filter(lesson__subject__course=c).first()
    LiveClass.objects.filter(course=c).update(status='cancelled')
    Material.objects.filter(course=c).delete(); Assignment.objects.filter(subject__course=c).delete(); Exam.objects.filter(course=c).delete()
    now = timezone.now()
    def lc(title, status, topic=None, **x):
        return LiveClass.objects.create(academy=a, course=c, lesson=t.lesson, topic=topic, title=title, status=status, room_name=f'{title}-{now.timestamp()}', scheduled_at=now, **x)
    saved = Material.objects.create(academy=a, course=c, title='Saved lesson', kind='recording', ready=True)
    lc('Running class', 'live', started_at=now); lc('Next class', 'scheduled', t); lc('Finished class', 'ended', t, started_at=now, ended_at=now); lc('Recorded class', 'ended', recording=saved, started_at=now, ended_at=now)
    Material.objects.create(academy=a, course=c, topic=t, title='Class notes', kind='link', url='https://example.com', ready=True)
    Assignment.objects.create(academy=a, subject=t.lesson.subject, title='Essay one', due_at=now + timedelta(days=3))
    e = Exam.objects.create(academy=a, course=c, title='Unit exam', is_published=True); e.lessons.add(t.lesson)
    print(json.dumps({'course': f'/learn/{c.public_id}', 'topic': f'/learn/{c.public_id}/topics/{t.public_id}', 'live': f'/learn/{c.public_id}/live'}))
`

test('live classes, recordings, assignments and exams are easy to tell apart', async ({ browser }) => {
  const d = demo()
  const out = execFileSync('docker', ['exec', 'academia-local-django-1', 'python', 'manage.py', 'shell', '-v0', '-c', FILL], { encoding: 'utf8' })
  const at = JSON.parse(out.trim().split('\n').at(-1)!)
  const page = await person(browser, d.student1, d.password)
  let place = page.getByRole('region', { name: 'Course content' }) // not the list beside it
  const row = (title: string) => place.getByRole('listitem').filter({ hasText: title }).last()

  await page.goto(at.course)
  await expect(row('Running class')).toContainText(/Live class.*Live now/s)
  for (const other of ['Next class', 'Finished class', 'Recorded class']) await expect(place.getByText(other)).toHaveCount(0)
  await expect(place.getByRole('heading', { name: 'Assignments' })).toBeVisible()
  await expect(place.getByRole('heading', { name: 'Exams' })).toBeVisible()
  const top = async (text: string) => (await place.getByRole('heading', { name: text, exact: true }).boundingBox())!.y
  expect(await top('Live now')).toBeLessThan(await top('Topics'))
  await page.screenshot({ path: 'test-results/shot-course.png', fullPage: true })
  await expect(place.getByRole('link', { name: /Essay one/ })).toHaveAttribute('href', /assignments/)
  await expect(place.getByRole('link', { name: /Unit exam/ })).toHaveAttribute('href', /exams/)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await place.getByRole('heading', { name: 'Assignments' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/shot-course-phone.png' })

  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(at.topic)
  place = page.getByRole('main')
  await expect(row('Running class')).toContainText(/Live class.*Live now/s)
  await expect(row('Next class')).toContainText(/Live class.*Upcoming/s)
  await expect(row('Recorded class')).toContainText('Recording')
  await expect(row('Recorded class')).not.toContainText(/Ended|Live class/)
  await expect(place.getByText('Finished class')).toHaveCount(0) // only in the history
  await expect(row('Class notes')).toContainText('Link')
  expect(await top('Live classes')).toBeLessThan(await top('Study materials'))
  await page.screenshot({ path: 'test-results/shot-topic.png', fullPage: true })

  await page.goto(at.live)
  await expect(page.getByRole('article').filter({ hasText: 'Running class' })).toContainText('Live now')
  await expect(page.getByText('Finished class')).toHaveCount(0)
  await page.getByRole('button', { name: 'History' }).click()
  await expect(page.getByRole('article').filter({ hasText: 'Finished class' }).first()).toContainText('Ended')
  await expect(page.getByRole('article').filter({ hasText: 'Recorded class' }).first()).toContainText('Recording')
  await page.screenshot({ path: 'test-results/shot-live.png', fullPage: true })
})
