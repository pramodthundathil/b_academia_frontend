import { expect, test } from '@playwright/test'
import { demo, press, person } from './helpers'

/** A small real PDF. */
function pdf(pages: number): Buffer {
  const parts = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${pages}/Kids[${Array.from({ length: pages }, (_, n) => `${4 + n * 2} 0 R`).join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
  for (let n = 0; n < pages; n++) {
    const text = `BT /F 40 Tf 60 700 Td (Page ${n + 1}) Tj ET`
    parts.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F 3 0 R>>>>/Contents ${5 + n * 2} 0 R>>`, `<</Length ${text.length}>>stream\n${text}\nendstream`)
  }
  let out = '%PDF-1.4\n'
  const at = parts.map((part, n) => {
    const start = out.length
    out += `${n + 1} 0 obj\n${part}\nendobj\n`
    return start
  })
  const table = at.map((start) => `${String(start).padStart(10, '0')} 00000 n \n`).join('')
  return Buffer.from(`${out}xref\n0 ${at.length + 1}\n0000000000 65535 f \n${table}trailer<</Size ${at.length + 1}/Root 1 0 R>>\nstartxref\n${out.length}\n%%EOF`)
}

test('a trainer uploads a book and a student reads on from the page they reached', async ({ browser }) => {
  const people = demo()
  const title = `Book ${Date.now()}`

  const trainer = await person(browser, people.trainer1, people.password)
  await trainer.goto('/books')
  await press(trainer, 'Upload book')
  const form = trainer.getByRole('dialog')
  await form.getByLabel('Course').click()
  await form.getByRole('option', { name: 'Demo course' }).click()
  const files = form.locator('input[type=file]').first()
  await files.setInputFiles({ name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 broken') })
  await form.getByRole('button', { name: 'Upload', exact: true }).click()
  await expect(form.getByRole('alert')).toContainText('damaged')
  await files.setInputFiles({ name: 'book.pdf', mimeType: 'application/pdf', buffer: pdf(120) })
  await form.getByLabel(/^Title/).fill(title)
  await form.getByRole('button', { name: 'Upload', exact: true }).click()
  await expect(trainer.getByRole('row', { name: title })).toContainText('120')

  const student = await person(browser, people.student1, people.password)
  const files_page = `/learn/${people.trainer_page.split('/')[2]}/files`
  const open = async () => {
    await student.goto(files_page)
    await student.getByRole('listitem').filter({ hasText: title }).last().getByRole('button', { name: 'Read' }).click()
  }
  const page = student.getByLabel(/^Page, of/)
  await open()
  await expect(page).toHaveValue('1')
  await student.keyboard.press('ArrowRight')
  await expect(page).toHaveValue('2–3')
  await page.fill('35')
  await page.press('Enter')
  await expect(page).toHaveValue('34–35')
  await expect.poll(() => student.locator('.stf__item img:visible').count()).toBe(2)
  await press(student, 'Exit reader')
  await expect(student.getByText('Page 35 of 120, 29% read')).toBeVisible()
  await open()
  await expect(page).toHaveValue('34–35')
})
