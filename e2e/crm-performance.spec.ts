import { expect, test, type Page } from '@playwright/test'

// Needs an academy with an admin, a role with only lead permissions, and some calls and closed leads:
// CRM_PASSWORD, and the addresses below. Skipped without it.
const password = process.env.CRM_PASSWORD ?? ''
const shots = process.env.CRM_SHOTS

test.skip(!password, 'CRM_PASSWORD is not set')

async function signIn(page: Page, email: string) {
  page.on('pageerror', (e) => { throw e })
  await page.goto('/login')
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel(/password/i).first().fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()
  await expect(page).not.toHaveURL(/login/)
}
const shot = async (page: Page, name: string) => {
  if (!shots) return
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true })
}
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

test('the leaderboard, its days, and one employee', async ({ page }) => {
  await signIn(page, 'admin1@example.com')
  await page.goto('/crm')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Performance' }).click()
  await expect(page.getByRole('heading', { name: 'Employee leaderboard' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Last 30 days' })).toHaveAttribute('aria-current', 'true')
  await expect(page.getByRole('row').nth(1)).toContainText('1')
  await shot(page, 'team')
  await page.getByRole('button', { name: 'Calls', exact: true }).click()
  await expect(page).toHaveURL(/by=calls/)
  await page.getByRole('button', { name: 'Last 7 days' }).click()
  await expect(page.getByRole('list').getByRole('button', { name: /connected$/ })).toHaveCount(7)
  await page.getByRole('list').getByRole('button', { name: /connected$/ }).last().hover()
  await page.getByLabel('From', { exact: true }).fill('2026-08-01')
  await expect(page.getByRole('heading', { name: 'Calls each week' })).toBeVisible()
  await expect(page.getByLabel('From', { exact: true })).toHaveValue('2026-08-01')

  const person = page.getByRole('row').nth(1).getByRole('link').first()
  const name = await person.innerText()
  await person.click()
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await expect(page.getByLabel('From', { exact: true })).toHaveValue('2026-08-01')
  await shot(page, 'person')
  const count = await page.getByRole('link', { name: /^Busy/ }).innerText()
  await page.getByRole('link', { name: /^Busy/ }).click()
  await expect(page.getByText(new RegExp(` of ${count.replace(/\D/g, '')}$`))).toBeVisible()
  await page.getByRole('link', { name: 'Joined and lost' }).click()
  await page.getByRole('button', { name: 'Lost', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Fees' }).first()).toBeVisible()
  await shot(page, 'person-closed')
  await page.getByRole('main').getByRole('link', { name: 'Performance' }).click()
  await expect(page.getByRole('heading', { name: 'Employee leaderboard' })).toBeVisible()
})

test('someone who sees only their own leads sees only their own numbers', async ({ page }) => {
  await signIn(page, 'caller@example.com')
  await page.goto('/crm/performance')
  await expect(page.getByRole('heading', { name: 'My performance' })).toBeVisible()
  await expect(page.getByText('Employee leaderboard')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Your rank' })).toBeVisible()
  await shot(page, 'mine')
  await page.goto('/crm/performance/items')
  await expect(page.getByText('You do not have permission')).toBeVisible()
})

test('every number opens as many rows as it says', async ({ page }) => {
  await signIn(page, 'admin1@example.com')
  for (const where of ['team', 'person']) {
    await page.goto('/crm/performance')
    if (where === 'person') await page.getByRole('row').nth(1).getByRole('link').first().click()
    const summary = page.getByRole('region', { name: 'Summary' })
    await expect(summary.getByRole('link')).toHaveCount(7)
    if (where === 'person') await expect(page.getByRole('heading', { name: 'Their rank' })).toBeVisible()
    const start = page.url()
    for (const label of ['Calls', 'Connected', 'Follow-ups done', 'New leads', 'Joined', 'Lost', 'Conversion']) {
      await page.goto(start)
      const card = summary.getByRole('link').filter({ has: page.getByText(label, { exact: true }) })
      const text = await card.innerText()
      const count = label === 'Conversion' ? /of (\d+)/.exec(text)![1] : /\n\s*(\d+)/.exec(text)![1]
      await card.click()
      const total = page.getByText(new RegExp(`^1–\\d+ of ${count}$`))
      await expect(total, `${where}: ${label}`).toBeVisible()
      await expect(page.getByRole('navigation', { name: 'Lists' })).toBeInViewport()
      if (label === 'Follow-ups done') await shot(page, `${where}-follow-ups`)
    }
  }
})

test('on a phone', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
  await signIn(page, 'admin1@example.com')
  await page.goto('/crm/performance')
  await expect(page.getByRole('heading', { name: 'Employee leaderboard' })).toBeVisible()
  await page.getByText(/^Most:/).first().waitFor()
  await shot(page, 'phone-team')
  await fits(page)
  await page.getByRole('main').getByRole('row').nth(1).getByRole('link').first().click()
  await expect(page.getByRole('heading', { name: 'Call status' })).toBeVisible()
  await shot(page, 'phone-person')
  await fits(page)
})
