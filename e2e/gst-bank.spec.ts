import { expect, test, type Page } from '@playwright/test'

// The same academy as in hr.spec.ts, freshly made, with a GSTIN and a state: HR_PASSWORD. Skipped without it.
const password = process.env.HR_PASSWORD ?? ''
const shots = process.env.HR_SHOTS

test.skip(!password, 'HR_PASSWORD is not set')
test.describe.configure({ mode: 'serial' })
test.use({ actionTimeout: 8_000 })

async function signIn(page: Page) {
  page.on('pageerror', (e) => { throw e })
  page.on('console', (m) => m.type() === 'error' && console.log(m.text()))
  await page.goto('/login')
  await page.getByLabel(/email/i).fill('admin@example.com')
  await page.getByLabel(/password/i).first().fill(password)
  await page.getByRole('button', { name: /sign in/i }).click()
  await expect(page).not.toHaveURL(/login/)
}
const shot = async (page: Page, name: string) => {
  if (!shots) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${shots}/gb-${name}.png`, fullPage: true })
}
const dialog = (page: Page) => page.getByRole('dialog')
const main = (page: Page) => page.getByRole('main')
const press = (page: Page, name: string | RegExp) => main(page).getByRole('button', { name }).first().click()
const send = (page: Page, name: string) => dialog(page).getByRole('button', { name, exact: true }).click()
const said = (page: Page, words: string) => expect(page.getByRole('status').getByText(words)).toBeVisible()
const option = (page: Page, name: string) => page.locator('[role=option]').filter({ hasText: name }).first().click()

// Everything happens in the month before this one, so that it can be settled.
const now = new Date()
const last = (d: number) => new Date(Date.UTC(now.getFullYear(), now.getMonth() - 1, d)).toISOString().slice(0, 10)
const indian = (iso: string) => iso.split('-').reverse().join('/')

async function fillLine(page: Page, item: string, ledger: string, price: string, hsn?: string) {
  const row = page.getByRole('group', { name: 'Line 1', exact: true })
  await row.getByLabel('Item of line 1').fill(item)
  await row.getByRole('combobox').first().fill(ledger)
  await option(page, ledger)
  await row.getByLabel('Price').fill(price)
  await row.getByLabel('GST of line 1').selectOption({ label: 'GST 18%' })
  if (hsn) await row.getByLabel('HSN or SAC code of line 1').fill(hsn)
}

test('GST is switched on', async ({ page }) => {
  await signIn(page)
  await page.goto('/accounts/gst')
  await main(page).getByRole('link', { name: 'Switch on GST' }).click()
  await page.getByLabel(/^Use GST from/).fill(last(1))
  await page.getByLabel(/^Your usual SAC code/).fill('999293')
  await press(page, 'Save')
  await said(page, 'GST settings saved')
  await expect(page.getByText('GST 18%')).toBeVisible()
  await shot(page, 'settings')
})

test('an invoice to another state has IGST', async ({ page }) => {
  await signIn(page)
  await page.goto('/accounts/customers')
  await press(page, 'Add customer')
  await dialog(page).getByLabel('Name').fill('Mysore School')
  await dialog(page).getByLabel(/^State/).selectOption({ label: 'Karnataka' })
  await send(page, 'Save')
  await page.getByRole('link', { name: 'Mysore School' }).click()
  await page.getByRole('link', { name: 'New invoice' }).click()
  await page.getByLabel('Date', { exact: true }).fill(last(10))
  await expect(page.getByText('Another state: IGST.')).toBeVisible()
  await fillLine(page, 'Workshop', 'Tuition fees', '10000')
  await expect(page.getByLabel('HSN or SAC code of line 1')).toHaveValue('999293')
  await expect(main(page).getByText('₹11,800.00')).toBeVisible()
  await shot(page, 'invoice-form')
  await press(page, /^Save$/)
  await press(page, 'Issue')
  await send(page, 'Issue')
  await expect(page.getByRole('heading', { name: 'Tax invoice' })).toBeVisible()
  await expect(page.getByText('IGST 18%')).toBeVisible()
  await expect(page.getByText('Karnataka (29)')).toBeVisible()
  await shot(page, 'invoice')
  await press(page, 'Receive payment')
  await dialog(page).getByLabel('Received on').fill(last(12))
  await dialog(page).getByLabel('Came into').fill('Bank')
  await option(page, 'Bank')
  await dialog(page).getByLabel(/^Reference/).fill('UTR998877')
  await send(page, 'Save')
  await said(page, 'Payment recorded')
})

test('the GST of a bill is claimed back', async ({ page }) => {
  await signIn(page)
  await page.goto('/accounts/vendors')
  await press(page, 'Add vendor')
  await dialog(page).getByLabel('Name').fill('Kochi Print')
  await dialog(page).getByLabel(/^GSTIN/).fill('32AAACK1234C1Z9')
  await send(page, 'Save')
  await page.getByRole('link', { name: 'Kochi Print' }).click()
  await page.getByRole('link', { name: 'Enter a bill' }).click()
  await page.getByLabel('Date', { exact: true }).fill(last(14))
  await page.getByLabel('Number on the bill').fill('KP-5')
  await fillLine(page, 'Brochures', 'Marketing', '5000', '4901')
  await expect(page.getByText('Same state: CGST and SGST.')).toBeVisible()
  await expect(page.getByLabel('Claim its GST back')).toBeChecked()
  await shot(page, 'bill-form')
  await press(page, /^Save$/)
  await press(page, 'Send for approval')
  await press(page, 'Approve')
  await send(page, 'Approve')
  await expect(page.getByRole('heading', { name: 'GST to claim back' })).toBeVisible()
  await press(page, 'Put it on hold')
  await press(page, 'It is in GSTR-2B now')
  await expect(page.getByText(/Counts in the return of/)).toBeVisible()
  await shot(page, 'bill')
  await press(page, 'Pay')
  await send(page, 'Send for approval')
  await said(page, 'Payment sent for approval')
  await page.goto('/accounts/payments?show=waiting')
  await press(page, /^Approve/)
  await send(page, 'Approve')
})

test('a month is settled, filed and paid', async ({ page }) => {
  await signIn(page)
  await page.goto('/accounts/received?tab=fees')
  await press(page, 'Add fees to the books')
  await dialog(page).getByLabel('GST of these fees').selectOption({ label: 'GST 18%' })
  await shot(page, 'fees')
  await send(page, 'Add them')
  await expect(page.getByText('In the books').first()).toBeVisible()
  await page.goto(`/accounts/gst?on=${last(1)}`)
  await expect(page.getByText('Not settled yet')).toBeVisible()
  await shot(page, 'gst')
  await page.getByRole('link', { name: 'Sales', exact: true }).click()
  await expect(page.getByText('Mysore School')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'By HSN or SAC code' })).toBeVisible()
  await shot(page, 'gst-sales')
  await page.getByRole('link', { name: 'Purchases', exact: true }).click()
  await expect(page.getByText('Kochi Print')).toBeVisible()
  await shot(page, 'gst-purchases')
  await page.getByRole('link', { name: 'Return', exact: true }).click()
  await press(page, 'Settle this period')
  await send(page, 'Settle')
  await said(page, 'GST settled')
  await press(page, 'I have filed it')
  await dialog(page).getByLabel(/^Reference/).fill('AA3212260001')
  await send(page, 'Save')
  await expect(page.getByText('Filed', { exact: true }).first()).toBeVisible()
  await shot(page, 'gst-filed')
  await main(page).getByRole('link', { name: 'Record the payment' }).click()
  await expect(page.getByLabel('Ledger of line 1')).toHaveValue('GST to pay')
  await expect(page.getByLabel('Credit of line 2')).not.toHaveValue('')
  await page.goto('/accounts/gst?tab=past')
  await expect(page.getByText('AA3212260001')).toBeVisible()
})

test('a bank statement is matched with the books', async ({ page }) => {
  await signIn(page)
  await page.goto('/accounts/bank')
  await main(page).getByRole('link', { name: /^Match with the bank/ }).first().click()
  const rows = [
    ['Kochi branch', '', '', '', '', ''],
    ['Date', 'Narration', 'Chq/Ref No', 'Withdrawal', 'Deposit', 'Balance'],
    [indian(last(12)), 'NEFT UTR998877 MYSORE SCHOOL', 'UTR998877', '', '11800.00', '11800.00'],
    [indian(last(20)), 'SMS CHARGES', '', '59.00', '', '11741.00'],
    [indian(last(28)), 'NEFT KOCHI PRINT', 'N5566', '5900.00', '', '5841.00'],
    ['Total', '', '', '5959.00', '11800.00', ''],
  ]
  await page.getByLabel('Bank statement').setInputFiles({ name: 'december.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.map((r) => r.join(',')).join('\n')) })
  await expect(page.getByRole('button', { name: 'Add 3 rows' })).toBeVisible()
  await shot(page, 'upload')
  await press(page, 'Add 3 rows')
  await said(page, '3 rows added, and 1 of them matched by themselves.')
  await expect(page.getByText('2 rows of the bank are not matched yet.')).toBeVisible()
  await shot(page, 'match')

  await press(page, /^Match: NEFT KOCHI PRINT/)
  await shot(page, 'dialog')
  await dialog(page).getByRole('button', { name: /^Mark as paid/ }).click()
  await said(page, 'Marked as paid and matched')

  await press(page, /^Match: SMS CHARGES/)
  await dialog(page).getByLabel('What it was for').fill('Bank charges')
  await option(page, 'Bank charges')
  await send(page, 'Send for approval')
  await page.getByRole('link', { name: 'Open its voucher' }).click()
  await press(page, 'Approve')
  await send(page, 'Approve')
  await expect(main(page).getByText('Posted').first()).toBeVisible()

  await page.goto('/accounts/bank')
  await main(page).getByRole('link', { name: /^Match with the bank/ }).first().click()
  await expect(page.getByText('They agree.')).toBeVisible()
  await shot(page, 'agree')
  await press(page, 'Finish until this day')
  await send(page, 'Finish')
  await expect(page.getByText('Finished. These days are fixed.')).toBeVisible()
  for (const [tab, words] of [['Matched', 'By its reference'], ['Only in the books', 'Since your first statement'], ['Statements', 'december.csv'], ['Finished', 'Open again']]) {
    await page.getByRole('link', { name: tab, exact: true }).click()
    await expect(main(page).getByText(words).first()).toBeVisible()
    await shot(page, `tab-${tab.toLowerCase().replaceAll(' ', '-')}`)
  }
})

test('both pages fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page)
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  for (const [name, path] of [['gst', `/accounts/gst?on=${last(1)}`], ['sales', `/accounts/gst?on=${last(1)}&tab=sales`], ['settings', '/accounts/settings?tab=gst'], ['invoice-form', '/accounts/invoices/new'], ['dashboard', '/accounts']]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    await fits()
    await shot(page, `phone-${name}`)
  }
  await page.goto('/accounts/bank')
  await main(page).getByRole('link', { name: /^Match with the bank/ }).first().click()
  await page.getByRole('link', { name: 'Matched', exact: true }).click()
  await expect(page.getByText('By its reference')).toBeVisible()
  await fits()
  await shot(page, 'phone-match')
})
