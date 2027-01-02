import { expect, test } from '@playwright/test'
import { demo, person } from './helpers'

test('a trainer adds an assignment from the list of every course, finds it and edits it', async ({ browser }) => {
  const people = demo()
  const title = `Essay ${Date.now()}`
  const page = await person(browser, people.trainer1, people.password)
  await expect(page.getByRole('heading', { name: 'Your courses' })).toBeVisible()
  const menu = page.getByRole('navigation', { name: 'Main' })
  await menu.getByRole('button', { name: 'Academics' }).click()
  await menu.getByRole('link', { name: 'Assignments' }).click()
  await expect(page).toHaveURL(/\/assignments$/)

  // Choosing a subject chooses its course too, so adding asks for neither.
  await page.getByRole('button', { name: 'Subject: all' }).click()
  await page.getByRole('button', { name: /^Demo subject/ }).click()
  await expect(page.getByRole('button', { name: 'Course: Demo course' })).toBeVisible()
  await page.getByRole('button', { name: 'Add assignment' }).click()
  await page.getByLabel(/^Title/).fill(title)
  await page.getByRole('button', { name: 'Add assignment' }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()

  // Back to the same filters.
  await page.getByRole('link', { name: 'All assignments' }).click()
  await expect(page.getByRole('button', { name: 'Subject: Demo subject' })).toBeVisible()
  const search = page.getByRole('searchbox', { name: /^Search assignment/ })
  await search.fill(title)
  await expect(page.getByRole('button', { name: /All assignments/ })).toContainText('1')
  await expect(page.getByRole('rowheader', { name: /Demo subject/ })).toBeVisible()
  await page.getByRole('link', { name: `Edit ${title}` }).click()
  await page.getByLabel(/^Title/).fill(`${title} again`)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { level: 1, name: `${title} again` })).toBeVisible()

  await page.goto(`/assignments?search=${title}`)
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(search).toHaveValue('')
  await expect(page).toHaveURL(/\/assignments$/)
})
