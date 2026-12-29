import { expect, test } from '@playwright/test'
import { badNetwork, cheat, demo, flowing, person, press, receiving, resentBy, stopped } from './helpers'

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
    await expect(student.getByRole('button', { name: 'Turn camera on' })).toBeDisabled()
    await press(teacher, /^Allow .*camera$/)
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
    await press(teacher, /^Mute (?!all)/)
    await expect(student.getByText(/The teacher muted you/)).toBeVisible()
    await expect(student.getByRole('button', { name: 'Turn microphone on' })).toBeDisabled()
    await stopped(teacher, 'audioPackets')
  })

  await test.step('the server stops a student who gets around the buttons', async () => {
    expect(await cheat(student, 0, 'audio')).toBeGreaterThan(20)
    await stopped(teacher, 'audioPackets')
    await press(teacher, /^Stop .*camera$/)
    await expect(student.getByText('The teacher turned off your camera.')).toBeVisible()
    expect(await cheat(student, 1, 'video')).toBeGreaterThan(5)
    await stopped(teacher, 'frames')
  })

  await test.step('allowed again', async () => {
    await press(teacher, /^Allow .* to speak$/)
    await press(teacher, /^Allow .*camera$/)
    await press(student, 'Turn microphone on')
    await press(student, 'Turn camera on')
    await flowing(teacher, 'loudness')
    await flowing(teacher, 'frames')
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
    await flowing(other, 'frames')
    await flowing(other, 'loudness')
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
    await press(teacher, 'End class')
    await press(teacher, 'End for everyone')
    await expect(student.getByRole('region', { name: 'Live class' })).toHaveCount(0)
    await expect(student.getByText(/This live class has ended/)).toBeVisible()
  })
})

test('people on bad networks keep a moving picture, and come back after an outage', async ({ browser }) => {
  const d = demo()
  const net = await badNetwork(0.05)
  const teachers = await badNetwork(0.05)
  const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password, teachers.port), person(browser, d.student1, d.password, net.port)])
  await teacher.goto(d.trainer_page)
  await press(teacher, /start live class/i)
  await press(teacher, 'Join live class')
  await press(teacher, 'Turn microphone on')
  await press(teacher, 'Turn camera on')
  await student.goto(d.student_page)
  await press(student, 'Join live class')
  await flowing(student, 'frames')

  const before = await receiving(student)
  const [sentAgain, droppedUp] = [await resentBy(teacher), teachers.droppedUp]
  await student.waitForTimeout(8000)
  const after = await receiving(student)
  const upload = { resent: (await resentBy(teacher)) - sentAgain, dropped: teachers.droppedUp - droppedUp }
  console.log('the teacher’s upload:', upload)
  expect(upload.resent).toBeLessThan(1.5 * upload.dropped) // each lost packet is asked for once or twice, not ten times
  console.log('5% loss for 8 s:', { frames: after.frames - before.frames, asked: after.lost - before.lost, resent: after.resent - before.resent, dropped: net.dropped })
  expect(after.resent - before.resent).toBeGreaterThan(0)
  expect(await resentBy(teacher)).toBeGreaterThan(0)
  expect((after.frames - before.frames) / 8).toBeGreaterThan(12)

  net.cut = true
  await expect(student.getByText('Connecting…').first()).toBeVisible({ timeout: 20_000 })
  net.cut = false
  await expect(student.getByText('Connecting…')).toHaveCount(0, { timeout: 25_000 })
  await flowing(student, 'frames')

  // The media server tells Django every 30 seconds who is in the room.
  await expect(async () => {
    await press(teacher, 'Refresh')
    await expect(teacher.getByRole('row', { name: /student1@/ })).toContainText('In class', { timeout: 1000 })
  }).toPass({ timeout: 40_000 })
  await expect(teacher.getByRole('row', { name: /student2@/ })).toContainText('Not joined')
  net.close()
  teachers.close()
})

test('a narrow connection gets a smaller picture, and the better one when there is room again', async ({ browser }) => {
  test.setTimeout(150_000)
  const d = demo()
  const net = await badNetwork(0)
  const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password, net.port)])
  await teacher.goto(d.trainer_page)
  await press(teacher, /start live class/i)
  await press(teacher, 'Join live class')
  await press(teacher, 'Turn microphone on')
  await press(teacher, 'Turn camera on')
  await student.goto(d.student_page)
  await press(student, 'Join live class')
  const width = async () => (await receiving(student)).width
  await expect.poll(width, { timeout: 30_000 }).toBe(1280)

  net.bitsPerSecond = 450_000
  await expect.poll(width, { timeout: 30_000 }).toBeLessThan(1280)
  await student.waitForTimeout(3000)
  const before = await receiving(student)
  await student.waitForTimeout(8000)
  const after = await receiving(student)
  console.log('450 kbps for 8 s:', { frames: after.frames - before.frames, sound: after.audioPackets - before.audioPackets, width: after.width })
  expect((after.frames - before.frames) / 8).toBeGreaterThan(10)
  expect(after.audioPackets - before.audioPackets).toBeGreaterThan(360) // of 400

  net.bitsPerSecond = Infinity
  await expect.poll(width, { timeout: 75_000 }).toBe(1280)
  net.close()
})
