import { expect, firefox, test, webkit } from '@playwright/test'
import { demo, flowing, person, press } from './helpers'

// Needs `npx playwright install firefox webkit`. WebKit is Safari's engine, but it is not Safari.
for (const [name, engine, options] of [
  ['Firefox', firefox, { firefoxUserPrefs: { 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true, 'media.autoplay.default': 0 } }],
  ['WebKit', webkit, {}],
] as const) {
  test(`a student in ${name} with a teacher in Chrome`, async ({ browser }) => {
    const d = demo()
    const other = await engine.launch({ ...options, channel: undefined, args: [] })
    const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(other, d.student1, d.password)])
    await teacher.goto(d.trainer_page)
    await press(teacher, /start live class/i)
    await press(teacher, 'Join live class')
    await press(teacher, 'Turn microphone on')
    await press(teacher, 'Turn camera on')
    await student.goto(d.student_page)
    await press(student, 'Join live class')
    await flowing(student, 'frames')
    await flowing(student, 'audioPackets')
    await press(teacher, 'Share screen')
    await flowing(student, 'screenFrames')
    if (name === 'Firefox') {
      await press(teacher, /^Allow .*camera$/)
      await press(student, 'Turn microphone on')
      await press(student, 'Turn camera on')
      await flowing(teacher, 'frames')
      await flowing(teacher, 'loudness')
      await press(teacher, /^Mute (?!all)/)
      await expect(student.getByText(/The teacher muted you/)).toBeVisible()
    }
    await other.close()
  })
}
