import { expect, test } from 'vitest'
import { marksWords, pagesOf, pdf } from './certificate'
import type { CertificateLayout, PaperMarks, TableItem } from './types'

const table: TableItem = { type: 'table', x: 0, y: 0, w: 100, h: 78, size: 11, font: 'inter', color: '#000000', head_color: '#000000', columns: ['marks'] }
const layout: CertificateLayout = { page: 'portrait', background: '#ffffff', border: 'none', border_color: '#000000', items: [table] }
const exam = (title: string): PaperMarks['exams'][number] => ({ title, subjects: ['Physics'], total_marks: 20, status: '', passed: null, score: null })
const card = (exams: number): PaperMarks => ({ exams: Array.from({ length: exams }, (_, n) => exam(`Exam ${n}`)), assignments: [], totals: { exams: null, assignments: null, all: null }, progress: 50 })
const words = (exams: number) => ({ student: '', course: '', date: '', number: '', academy: '', ...marksWords(card(exams)) })

test('rows that do not fit go on another page', () => {
  // 78 mm holds the heading and 9 rows of 7.76 mm.
  expect([0, 1, 9, 10, 18, 19].map((n) => pagesOf(layout, words(n)))).toEqual([1, 1, 1, 2, 2, 3])
  expect(pagesOf({ ...layout, items: [] }, words(50))).toBe(1)
})

test('nothing marked yet still reads well', () => {
  const w = marksWords(card(1))
  expect([w.marks, w.percentage, w.grade, w.progress]).toEqual(['–', '–', '–', '50%'])
  expect(w.rows).toEqual([{ name: 'Exam 0', subject: 'Physics', marks: '–', out_of: '20', percent: '–', grade: '–', result: 'Not taken' }])
})

test('every page is in the PDF, and its table of contents is right', async () => {
  const bytes = await pdf([new Uint8Array([1, 2]), new Uint8Array([3])], 210, 297).text()
  expect(bytes).toContain('/Kids [3 0 R 6 0 R] /Count 2')
  const starts = [...bytes.matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1]))
  expect(starts).toHaveLength(8)
  starts.forEach((at, n) => expect(bytes.slice(at).startsWith(`${n + 1} 0 obj`)).toBe(true))
})
