import { expect, test } from 'vitest'
import { day, filled, likelyMonth, monthName, recentMonths, span } from './options'

test('a day is never moved by a time zone', () => {
  expect(day('2027-01-01')).toBe('1 Jan 2027')
  expect(day(null)).toBe('–')
  expect(monthName('2026-12-01')).toBe('December 2026')
})

test('the month a payroll is wanted for', () => {
  expect(likelyMonth(new Date(2027, 0, 2))).toBe('2026-12')
  expect(likelyMonth(new Date(2027, 0, 20))).toBe('2027-01')
})

test('leave in words', () => {
  expect(span({ first: '2027-01-05', last: '2027-01-05', half_day: true })).toBe('5 Jan 2027, half day')
  expect(span({ first: '2027-01-05', last: '2027-01-06', half_day: false })).toBe('5 Jan 2027 to 6 Jan 2027')
})

test('empty boxes are sent as nothing', () => {
  expect(filled({ a: '', b: 0, c: false, d: 'x' })).toEqual({ a: null, b: 0, c: false, d: 'x' })
})

test('payroll is offered from October 2026 to this month', () => {
  expect(recentMonths(new Date(2027, 0, 2)).map((m) => m.value)).toEqual(['2027-01', '2026-12', '2026-11', '2026-10'])
  expect(recentMonths(new Date(2028, 5, 30))).toHaveLength(12)
})
