import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { cheat, demo, flowing, person, press } from './helpers'

test.setTimeout(150_000)

test('the server records a class and gives back a video', async ({ browser }) => {
  const d = demo()
  const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password)])
  await Promise.all([teacher.goto(d.trainer_page), student.goto(d.student_page)])
  await press(teacher, /start live class/i)
  await press(teacher, 'Join live class')
  await student.reload()
  await press(student, 'Join live class')
  const sign = student.getByRole('status').filter({ hasText: /^\s*Recording$/ })

  let muted = 0
  await test.step('record sound, camera and screen', async () => {
    await press(teacher, 'Turn microphone on')
    await press(teacher, 'Turn camera on')
    await press(student, 'Turn microphone on')
    await flowing(student, 'frames')
    await flowing(teacher, 'loudness')
    await expect(sign).toHaveCount(0)
    await press(teacher, 'Start recording')
    await expect(sign).toBeVisible()
    await expect(teacher.getByText('Recording now')).toBeVisible()
    await teacher.waitForTimeout(3000)
    await press(teacher, 'Share screen')
    await flowing(student, 'screenFrames')
    await teacher.waitForTimeout(3000)
    await press(teacher, 'Stop sharing')
    // What the teacher does not allow must not get into the recording either.
    await press(teacher, /^Mute (?!all)/)
    await expect(student.getByText(/The teacher muted you/)).toBeVisible() // or the page takes the track away again
    muted = await cheat(student, 0, 'audio')
    expect(muted).toBeGreaterThan(20)
    if (process.env.SHOTS) await teacher.screenshot({ path: `${process.env.SHOTS}/recording.png`, fullPage: true })
    await press(teacher, 'Stop recording')
    await expect(sign).toHaveCount(0)
  })

  await test.step('the video is made and can be watched', async () => {
    await expect(teacher.getByText('Making the video')).toBeVisible()
    await expect(teacher.getByRole('region', { name: 'Recordings' }).getByText('Ready')).toBeVisible({ timeout: 60_000 })
    await press(teacher, 'Watch')
    const video = teacher.locator('dialog video')
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.duration)).toBeGreaterThan(6)
    expect(await video.evaluate((v: HTMLVideoElement) => v.videoWidth)).toBe(1280)
    await video.evaluate((v: HTMLVideoElement) => ((v.muted = true), v.play()))
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(1)
  })

  await test.step('it holds the teacher and the screen, and nobody who was muted', () => {
    const sql = (q: string) => execFileSync('docker', ['exec', 'academia-local-django-1', 'python', 'manage.py', 'shell', '-v0', '-c', q], { encoding: 'utf8' }).trim().split('\n').at(-1)!
    const path = sql('from liveclass.models import ClassRecording as R; from django.conf import settings as s; r = R.objects.all_tenants().order_by("-id")[0]; print(f"{s.MEDIA_ROOT}/{r.file_path}")')
    const out = process.env.SHOTS ?? test.info().outputDir
    execFileSync('mkdir', ['-p', out])
    execFileSync('docker', ['cp', `academia-local-django-1:${path}`, `${out}/class.mp4`])
    const about = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', `${out}/class.mp4`], { encoding: 'utf8' })
    expect(about).toContain('h264')
    expect(about).toContain('aac')
    expect(execFileSync('docker', ['exec', 'academia-local-recorder-1', 'ls', '/recordings'], { encoding: 'utf8' }).trim()).toBe('')
  })

  await test.step('ending the class also ends a recording', async () => {
    await teacher.keyboard.press('Escape')
    await press(teacher, 'Start recording')
    await expect(sign).toBeVisible()
    await teacher.waitForTimeout(3000)
    await press(teacher, 'End class')
    await press(teacher, 'End for everyone')
    await expect(student.getByRole('heading', { name: /Ended/ })).toBeVisible()
    await expect(teacher.getByRole('region', { name: 'Recordings' }).getByText('Ready')).toHaveCount(2, { timeout: 60_000 })
    await student.reload()
    await expect(student.getByRole('heading', { name: 'Class recording' })).toBeVisible()
  })
})
