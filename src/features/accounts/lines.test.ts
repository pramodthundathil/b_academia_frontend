import { describe, expect, it } from 'vitest'
import { topOf } from './MonthChart'
import { amountOf, another, later, problemOf, sums, type Draft, isSameState, roundingOf, splitOf } from './lines'
import { side } from './parts'

const line = (key: number, debit: string, credit: string, ledger = 'x'): Draft => ({ key, ledger, shown: '', debit, credit, detail: '' })

describe('voucher lines', () => {
  it('adds up to the paisa', () => {
    expect(sums([line(0, '0.1', ''), line(1, '0.2', ''), line(2, '', '0.3')])).toEqual({ debit: 30, credit: 30 })
  })
  it('fills in what is missing on the next line', () => {
    expect(another([line(0, '1000.55', '')])).toMatchObject({ key: 1, debit: '', credit: '1000.55' })
    expect(another([line(0, '', '20')])).toMatchObject({ debit: '20.00', credit: '' })
    expect(another([])).toMatchObject({ key: 0, debit: '', credit: '' })
  })
  it('says what is wrong', () => {
    const two = [line(0, '10', ''), line(1, '', '10')]
    expect(problemOf(two, true)).toBe('')
    expect(problemOf([...two, line(2, '', '', '')], true)).toBe('') // an unused line does not matter
    expect(problemOf([line(0, '10', '', '')], false)).toMatch('Choose a ledger')
    expect(problemOf([line(0, '', '')], false)).toMatch('amount')
    expect(problemOf([line(0, '10', '')], false)).toBe('') // a draft may be unfinished
    expect(problemOf([line(0, '10', ''), line(1, '', '9.99')], true)).toMatch('equal')
  })
})

describe('numbers', () => {
  it('shows a balance with its side', () => {
    expect(side('-500')).toMatch(/500.*Cr$/)
    expect(side('500.00')).toMatch(/500.*Dr$/)
  })
  it('ends the axis of the chart at a round number', () => {
    expect([0, 90, 130, 21190, 300000].map(topOf)).toEqual([1, 100, 200, 25000, 500000])
  })
})

describe('bills', () => {
  it('works out an amount to the paisa', () => {
    expect(amountOf('2.5', '33.33')).toBe(8333)
    expect(amountOf('', '10')).toBe(1000)
    expect(amountOf('3', '')).toBe(0)
  })
  it('adds GST or takes it out, as the server does', () => {
    expect(splitOf(100_000, '18.00', true, false)).toEqual({ taxable: 100_000, cgst: 9_000, sgst: 9_000, igst: 0 })
    expect(splitOf(118_000, '18.00', true, true)).toEqual({ taxable: 100_000, cgst: 9_000, sgst: 9_000, igst: 0 })
    expect(splitOf(99_999, '18.00', false, true)).toEqual({ taxable: 84_745, cgst: 0, sgst: 0, igst: 15_254 })
    expect(splitOf(3_333, '5.00', true, false)).toEqual({ taxable: 3_333, cgst: 83, sgst: 83, igst: 0 })
    expect(splitOf(5_000, 0, true, true)).toEqual({ taxable: 5_000, cgst: 0, sgst: 0, igst: 0 })
  })
  it('knows when both are in one state', () => {
    expect(isSameState('invoice', '32', '', '')).toBe(true)
    expect(isSameState('invoice', '32', '29', '')).toBe(false)
    expect(isSameState('invoice', '32', '29', '32')).toBe(true)
    expect(isSameState('bill', '32', '29', '')).toBe(false)
    expect(isSameState('bill', '32', '29', '29')).toBe(true)
  })
  it('rounds a total to whole rupees', () => {
    expect([10_049, 10_050, 10_000].map(roundingOf)).toEqual([-49, 50, 0])
  })
  it('counts days over the end of a month', () => {
    expect(later('2026-12-20', 15)).toBe('2027-01-04')
    expect(later('2027-01-02', 0)).toBe('2027-01-02')
  })
})
