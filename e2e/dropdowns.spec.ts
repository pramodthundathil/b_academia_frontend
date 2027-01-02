import { expect, test } from '@playwright/test'
import { demo, person } from './helpers'

test('a dropdown reads nothing until it is opened, then three rows, then what is typed', async ({ browser }) => {
  const people = demo()
  const page = await person(browser, people.trainer1, people.password)
  const asked: string[] = []
  page.on('request', (r) => /\/(courses|subjects|lessons|topics)\/\?/.test(r.url()) && asked.push(new URL(r.url()).search))
  await page.goto('/live-classes')
  await page.getByRole('button', { name: 'Schedule live class' }).click()
  const form = page.getByRole('dialog')
  const course = form.getByLabel('Which course is it for?')
  await expect(course).toBeFocused()
  await page.waitForLoadState('networkidle')
  await expect(form.getByRole('listbox')).toHaveCount(0)
  expect(asked).toEqual([])

  await course.click()
  await expect(form.getByRole('option', { name: 'Demo course' })).toBeVisible()
  expect(asked).toEqual(['?page_size=3'])
  await course.press('z')
  await expect(form.getByText('Nothing found.')).toBeVisible()
  expect(asked.at(-1)).toBe('?page_size=3&search=z')

  // Escape closes the list and leaves the window open.
  await course.press('Escape')
  await expect(form.getByRole('listbox')).toHaveCount(0)
  await expect(course).toBeVisible()
  await course.pressSequentially('dem')
  await expect(form.getByRole('option')).toHaveCount(1)
  await course.press('Enter')
  await expect(course).toHaveValue('Demo course')
  await form.getByRole('button', { name: 'Continue' }).click()

  const lesson = form.getByLabel('Lesson')
  await expect(form.getByLabel(/^Topic/)).toHaveCount(0)
  await lesson.click()
  await form.getByRole('option').first().click()
  await form.getByLabel(/^Topic/).click()
  await expect(form.getByRole('option', { name: 'The whole lesson' })).toBeVisible()
  await form.getByRole('option').nth(1).click()
  await expect(form.getByLabel(/^Topic/)).not.toHaveValue('')
  expect(asked.every((q) => q.includes('page_size=3'))).toBe(true)
})
