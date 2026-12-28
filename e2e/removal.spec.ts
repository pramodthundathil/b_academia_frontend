import { expect, test } from '@playwright/test'
import { demo, person, press } from './helpers'

test('a removed student is put out at once, and stays out until let back', async ({ browser }) => {
  const d = demo()
  const [teacher, student] = await Promise.all([person(browser, d.trainer1, d.password), person(browser, d.student1, d.password)])
  await teacher.goto(d.trainer_page)
  await press(teacher, /start live class/i)
  await press(teacher, 'Join live class')
  await expect(teacher.getByText('1 in class')).toBeVisible()
  await student.goto(d.student_page)
  await press(student, 'Join live class')
  await expect(teacher.getByText('2 in class')).toBeVisible()

  await press(teacher, /^Remove /)
  await press(teacher, 'Remove from class')
  await expect(teacher.getByText('1 in class')).toBeVisible({ timeout: 5000 })
  await expect(student.getByText('You no longer have access to this class.')).toBeVisible()
  await press(student, 'Join again')
  await expect(student.getByText('The teacher removed you from this class.')).toBeVisible()

  await press(teacher, /^Let .* back in$/)
  await expect(teacher.getByRole('region', { name: 'Removed students' })).toHaveCount(0)
  await press(student, 'Join again')
  await expect(teacher.getByText('2 in class')).toBeVisible()
})
