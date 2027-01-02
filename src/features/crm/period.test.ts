import { expect, test } from 'vitest'
import { changed, periodFrom, presets, todayIn } from './period'

const today = '2027-01-02'
const from = (text: string) => periodFrom(new URLSearchParams(text), today)

test('today is the day at the academy', () => {
  expect(todayIn('Asia/Kolkata', new Date('2027-01-01T20:00:00Z'))).toBe(today)
  expect(todayIn('America/New_York', new Date('2027-01-02T03:00:00Z'))).toBe('2027-01-01')
})

test('periods to choose from', () => {
  const found = Object.fromEntries(presets(today).map((p) => [p.label, [p.from, p.to]]))
  expect(found['Last 30 days']).toEqual(['2026-12-04', today])
  expect(found['Last 7 days']).toEqual(['2026-12-27', today])
  expect(found['This month']).toEqual(['2027-01-01', today])
  expect(found['Last month']).toEqual(['2026-12-01', '2026-12-31'])
})

test('days in the address are used only when they make sense', () => {
  expect(from('from=2026-12-01&to=2026-12-31')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  for (const bad of ['', 'from=2026-12-01', 'from=x&to=y', 'from=2026-12-31&to=2026-12-01', 'from=2027-01-01&to=2027-02-01', 'from=2025-01-01&to=2027-01-01'])
    expect(from(bad).from).toBe('2026-12-04')
})

test('changing one day moves the other only when it must', () => {
  const now = { from: '2026-12-10', to: '2026-12-20' }
  expect(changed(now, 'from', '2026-12-15', today)).toEqual({ from: '2026-12-15', to: '2026-12-20' })
  expect(changed(now, 'from', '2026-12-25', today)).toEqual({ from: '2026-12-25', to: '2026-12-25' })
  expect(changed(now, 'to', '2026-12-05', today)).toEqual({ from: '2026-12-05', to: '2026-12-05' })
  expect(changed(now, 'from', '2025-01-01', today)).toEqual({ from: '2025-01-01', to: '2026-01-01' })
  for (const typing of ['', '0002-12-15', '2027-01-03']) expect(changed(now, 'from', typing, today)).toBeNull()
})
