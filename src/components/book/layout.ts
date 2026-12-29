// How a book lies on the screen. A "leaf" counts from 0 and includes a cover picture, if there is one.

export type Size = { width: number; height: number; isDouble: boolean }

export const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3]
const PHONE = 640

/** The size of one page. Two lie side by side when there is room for both to be readable. */
export function fit(room: { width: number; height: number }, ratio: number, leaves: number, zoom = 1): Size {
  const inside = (width: number) => Math.min(width, room.height * ratio)
  const single = inside(room.width)
  const half = inside(room.width / 2)
  const isDouble = leaves > 1 && room.width >= PHONE && half >= single * 0.6
  const width = Math.max(80, Math.floor((isDouble ? half : single) * zoom))
  return { width, height: Math.floor(width / ratio), isDouble }
}

/** The leaves that can be seen when the book is open at this one. The first, and a last one left over, lie alone. */
export function visible(leaf: number, leaves: number, isDouble: boolean): number[] {
  if (!isDouble || leaf <= 0) return [Math.max(0, leaf)]
  const left = leaf % 2 ? leaf : leaf - 1
  return left + 1 < leaves ? [left, left + 1] : [left]
}

/** What to draw, most needed first: what is open, the next ones, then the ones before. */
export function wanted(leaf: number, leaves: number, isDouble: boolean): number[] {
  const open = visible(leaf, leaves, isDouble)
  const last = open[open.length - 1]
  const around = isDouble ? [last + 1, last + 2, open[0] - 1, open[0] - 2, last + 3, last + 4] : [last + 1, last - 1, last + 2, last - 2]
  return [...open, ...around].filter((n) => n >= 0 && n < leaves)
}
