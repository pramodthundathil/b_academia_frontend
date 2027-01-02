import { createHmac } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

// Needs the people of crm.spec.ts, and a server whose WhatsApp calls are answered by a stand-in:
// WHATSAPP_PASSWORD. Never run it against a server that reaches the real WhatsApp.
const password = process.env.WHATSAPP_PASSWORD ?? ''
const shots = process.env.CRM_SHOTS
test.skip(!password, 'WHATSAPP_PASSWORD is not set')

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

async function connect(page: Page, number: string, account: string) {
  await page.goto('/crm/whatsapp/setup')
  await page.getByRole('button', { name: 'Connect WhatsApp' }).click()
  await page.getByLabel('Phone number ID').fill(number)
  await page.getByLabel('WhatsApp Business Account ID').fill(account)
  await page.getByLabel('Access token').fill('token')
  await page.getByLabel('App secret').fill('secret')
  await page.getByRole('dialog').getByRole('button', { name: 'Connect' }).click()
  await expect(page.getByRole('heading', { name: 'Templates' })).toBeVisible()
  return new URL(await page.getByRole('main').locator('code').first().innerText()).pathname
}

async function write(page: Page, path: string, number: string, text: string) {
  const value = {
    metadata: { phone_number_id: number },
    contacts: [{ wa_id: '919811122233', profile: { name: 'Meera Nair' } }],
    messages: [{ id: `wamid.${Date.now()}`, from: '919811122233', timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: text } }],
  }
  const data = JSON.stringify({ entry: [{ changes: [{ field: 'messages', value }] }] })
  const sign = createHmac('sha256', 'secret').update(data).digest('hex')
  const r = await page.request.post(path, { data, headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': `sha256=${sign}` } })
  expect(r.status()).toBe(200)
}

test('each academy has its own number, templates and chats', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage()
  await signIn(page, 'admin1@example.com')
  await page.goto('/crm/whatsapp')
  await expect(page.getByText(/not connected yet/)).toBeVisible()
  await page.getByRole('link', { name: 'Set up' }).click()
  await shot(page, 'wa-how-to')
  const path = await connect(page, '77701', '55501')
  await expect(page.getByText('welcome_offer')).toBeVisible()
  await shot(page, 'wa-setup')

  const other = await (await browser.newContext()).newPage()
  await signIn(other, 'admin2@example.com')
  await connect(other, '77702', '55502')
  await expect(other.getByText('fees_due')).toBeVisible()
  await expect(other.getByText('welcome_offer')).toHaveCount(0)

  await write(page, path, '77701', 'Hello, what are the piano fees?')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'WhatsApp' }).click()
  await expect(page.getByText('Hello, what are the piano fees?')).toBeVisible()
  await expect(page.getByText('New', { exact: true }).first()).toBeVisible()
  await shot(page, 'wa-inbox')
  await page.getByRole('link', { name: 'Meera Nair' }).click()
  await expect(page.getByRole('log')).toContainText('Hello, what are the piano fees?')
  await page.getByLabel('Write a WhatsApp message').fill('Hello Meera, 2,000 a month.')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('log')).toContainText('2,000 a month')
  await expect(page.getByRole('log').getByText(/Sent$/)).toBeVisible()
  // A new message shows up by itself.
  await write(page, path, '77701', 'Thank you!')
  await expect(page.getByRole('log')).toContainText('Thank you!', { timeout: 15_000 })

  await page.getByRole('button', { name: 'Send template' }).click()
  await page.getByLabel('Template', { exact: true }).click()
  await expect(page.getByRole('option', { name: /picture_offer/ })).toHaveCount(0)
  await page.getByRole('option', { name: /welcome_offer/ }).click()
  await expect(page.getByLabel('Blank {{1}}')).toHaveValue('Meera Nair')
  await page.getByRole('button', { name: 'Send', exact: true }).last().click()
  await expect(page.getByText('Blank {{2}} is required.')).toBeVisible()
  await page.getByLabel('Blank {{2}}').fill('Piano')
  await shot(page, 'wa-template')
  await page.getByRole('dialog').getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.getByRole('log')).toContainText('Hi Meera Nair, join our Piano class')
  await shot(page, 'wa-chat')

  await other.goto('/crm/whatsapp')
  await expect(other.getByText(/No chats here/)).toBeVisible()

  // Someone who never wrote can only be sent a template.
  await page.goto('/crm/leads?q=number')
  await page.getByRole('link', { name: /Lead number/ }).first().click()
  await page.getByRole('navigation', { name: 'Lead' }).getByRole('link', { name: 'WhatsApp' }).click()
  await expect(page.getByText(/WhatsApp allows only a template/)).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/crm/whatsapp')
  await page.getByRole('link', { name: 'Meera Nair' }).click()
  await expect(page.getByRole('log')).toContainText('Thank you!')
  await shot(page, 'wa-phone')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})
