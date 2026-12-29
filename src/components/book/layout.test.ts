import { expect, test } from 'vitest'
import { fit, visible, wanted } from './layout'

const A4 = 210 / 297

test('two pages on a computer, one on a phone or an upright tablet', () => {
  expect(fit({ width: 1280, height: 700 }, A4, 100).isDouble).toBe(true)
  expect(fit({ width: 1024, height: 668 }, A4, 100).isDouble).toBe(true)
  expect(fit({ width: 390, height: 700 }, A4, 100).isDouble).toBe(false)
  expect(fit({ width: 768, height: 924 }, A4, 100).isDouble).toBe(false)
  expect(fit({ width: 1280, height: 700 }, A4, 1).isDouble).toBe(false)
})

test('the book always fits, keeps its shape, and grows with zoom', () => {
  for (const ratio of [A4, 1 / A4, 16 / 9])
    for (const [width, height] of [[1280, 700], [390, 700], [800, 330]]) {
      const size = fit({ width, height }, ratio, 50)
      expect(size.width * (size.isDouble ? 2 : 1)).toBeLessThanOrEqual(width)
      expect(size.height).toBeLessThanOrEqual(height)
      expect(size.width / size.height).toBeCloseTo(ratio, 1)
    }
  const one = fit({ width: 1280, height: 700 }, A4, 50)
  expect(fit({ width: 1280, height: 700 }, A4, 50, 2).width).toBeCloseTo(one.width * 2, -1)
})

test('the cover lies alone, and then pages in pairs', () => {
  expect(visible(0, 6, true)).toEqual([0])
  expect(visible(1, 6, true)).toEqual([1, 2])
  expect(visible(2, 6, true)).toEqual([1, 2])
  expect(visible(5, 6, true)).toEqual([5])
  expect(visible(4, 5, true)).toEqual([3, 4])
  expect(visible(3, 6, false)).toEqual([3])
})

test('only pages near the open ones are drawn', () => {
  expect(wanted(0, 100, true)).toEqual([0, 1, 2, 3, 4])
  expect(wanted(50, 100, true)).toEqual([49, 50, 51, 52, 48, 47, 53, 54])
  expect(wanted(99, 100, false)).toEqual([99, 98, 97])
})
