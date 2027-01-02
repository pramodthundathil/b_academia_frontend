import { expect, test } from 'vitest'
import { dueOn } from '../../lib/format'
import { inDays, momentOf, startPlan, whatsappLink } from './options'

test('a WhatsApp link has a country code', () => {
  expect(whatsappLink('98765 43210')).toBe('https://wa.me/919876543210')
  expect(whatsappLink('098765-43210')).toBe('https://wa.me/919876543210')
  expect(whatsappLink('+971 50 123 4567')).toBe('https://wa.me/971501234567')
})

test('a follow-up starts at this moment', () => {
  const now = new Date(2027, 0, 2, 9, 5)
  expect(startPlan(null, true, now)).toEqual({ day: '2027-01-02', time: '09:05' })
  expect(startPlan(new Date(2027, 0, 1).toISOString(), true, now)).toEqual({ day: '2027-01-02', time: '09:05' })
  expect(startPlan(new Date(2027, 0, 5, 16, 30).toISOString(), true, now)).toEqual({ day: '2027-01-05', time: '16:30' })
  expect(startPlan(new Date(2027, 0, 5, 23, 59).toISOString(), false, now)).toEqual({ day: '2027-01-05', time: '' })
})

test('planning with one press crosses months', () => {
  expect(inDays(1, new Date(2027, 0, 31, 23, 59))).toBe('2027-02-01')
  expect(inDays(7, new Date(2026, 11, 28))).toBe('2027-01-04')
})

test('the time can be left out', () => {
  expect(momentOf({ day: '2027-01-05', time: '' })).toEqual({ at: null, on: '2027-01-05' })
  expect(momentOf({ day: '2027-01-05', time: '16:30' })).toEqual({ at: new Date(2027, 0, 5, 16, 30).toISOString(), on: null })
  expect(momentOf({})).toEqual({ at: null, on: null })
})

test('a day without a time is late only once it is over', () => {
  const end = '2027-01-02T18:29:59Z' // the last second of 2 January in India
  expect(dueOn(end, new Date('2027-01-02T18:00:00Z'))).toEqual({ text: 'Due today', late: false })
  expect(dueOn(end, new Date('2027-01-02T18:31:00Z')).late).toBe(true)
  expect(dueOn(end, new Date('2027-01-01T06:00:00Z')).text).toBe('Due tomorrow')
})
