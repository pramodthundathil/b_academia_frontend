import type { CertificateLayout } from './types'

/** In the order they are offered. `two` has a second colour. Keep in step with api/views/certificates.py. */
export const BORDERS = {
  none: { name: 'None', two: false },
  single: { name: 'One line', two: false },
  double: { name: 'Two lines', two: true },
  rounded: { name: 'Rounded', two: false },
  rounded_double: { name: 'Rounded double', two: true },
  scoop: { name: 'Scooped corners', two: true },
  deco: { name: 'Art deco', two: true },
  beads: { name: 'Beads', two: true },
  floral: { name: 'Floral corners', two: true },
  wave: { name: 'Woven', two: true },
  key: { name: 'Greek key', two: true },
  ribbon: { name: 'Corner ribbons', two: true },
} as const
export type Border = keyof typeof BORDERS

type G = CanvasRenderingContext2D

/** Draw along each edge in turn: x runs along it, y points into the page. */
function edges(g: G, w: number, h: number, draw: (length: number) => void) {
  for (const [x, y, turn, length] of [[0, 0, 0, w], [w, 0, 1, h], [w, h, 2, w], [0, h, 3, h]]) {
    g.save()
    g.translate(x, y)
    g.rotate((turn * Math.PI) / 2)
    draw(length)
    g.restore()
  }
}

/** Draw in each corner: the corner is at 0, 0 and the page is to the right and below. */
function corners(g: G, w: number, h: number, draw: () => void) {
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    g.save()
    g.translate(x * w, y * h)
    g.scale(x ? -1 : 1, y ? -1 : 1)
    draw()
    g.restore()
  }
}

/** Measurements are in millimetres, on a page `w` wide and `h` high. */
export function paintBorder(g: G, layout: CertificateLayout, w: number, h: number) {
  const main = layout.border_color
  const accent = layout.border_accent ?? main
  const pen = (color: string, thick: number) => {
    g.strokeStyle = g.fillStyle = color
    g.lineWidth = thick
  }
  const frame = (edge: number, thick: number, color = main, round = 0) => {
    pen(color, thick)
    g.beginPath()
    g.roundRect(edge, edge, w - edge * 2, h - edge * 2, round)
    g.stroke()
  }
  const dot = (x: number, y: number, r: number) => {
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  /** A closed line whose corners are cut to a shape. `cut` goes from the left edge to the top edge. */
  const cutFrame = (edge: number, thick: number, color: string, cut: [number, number][]) => {
    pen(color, thick)
    const [a, b] = [w - edge, h - edge]
    const back = [...cut].reverse()
    const path = [
      ...cut.map(([x, y]) => [edge + x, edge + y]),
      ...back.map(([x, y]) => [a - x, edge + y]),
      ...cut.map(([x, y]) => [a - x, b - y]),
      ...back.map(([x, y]) => [edge + x, b - y]),
    ]
    g.beginPath()
    for (const [x, y] of path) g.lineTo(x, y)
    g.closePath()
    g.stroke()
  }

  g.save()
  g.lineCap = g.lineJoin = 'round'
  switch (layout.border) {
    case 'single':
      frame(7, 1.2)
      break
    case 'double':
      g.lineJoin = 'miter'
      frame(7, 4)
      frame(13, 0.5, accent)
      break
    case 'rounded':
      frame(8, 1.6, main, 14)
      break
    case 'rounded_double':
      frame(8, 3, main, 16)
      frame(12.5, 0.6, accent, 11.5)
      break
    case 'scoop': {
      const arc = (r: number) => Array.from({ length: 25 }, (_, i): [number, number] => [r * Math.sin((i / 24) * (Math.PI / 2)), r * Math.cos((i / 24) * (Math.PI / 2))])
      cutFrame(7, 1.4, main, arc(16))
      cutFrame(10, 0.5, accent, arc(16))
      corners(g, w, h, () => {
        pen(accent, 0.5)
        g.beginPath()
        g.arc(12, 12, 4, 0, Math.PI * 2)
        g.stroke()
        dot(12, 12, 2.2)
      })
      break
    }
    case 'deco': {
      const steps = (s: number): [number, number][] => [[0, 3 * s], [s, 3 * s], [s, 2 * s], [2 * s, 2 * s], [2 * s, s], [3 * s, s], [3 * s, 0]]
      g.lineJoin = 'miter'
      cutFrame(7, 1.6, main, steps(6))
      cutFrame(10, 0.5, accent, steps(6))
      corners(g, w, h, () => {
        pen(accent, 0.5)
        g.translate(11.5, 11.5)
        g.rotate(Math.PI / 4)
        g.strokeRect(-3, -3, 6, 6)
        g.fillRect(-1.6, -1.6, 3.2, 3.2)
      })
      break
    }
    case 'beads': {
      frame(6.5, 0.6)
      frame(12.5, 0.6)
      g.fillStyle = accent
      const beads = (length: number) => {
        const run = length - 19
        const n = Math.round(run / 4)
        for (let i = 0; i < n; i++) dot(9.5 + (run * i) / n, 9.5, i === 0 ? 2 : 1.1)
      }
      edges(g, w, h, beads)
      break
    }
    case 'floral': {
      frame(7, 0.5, accent)
      frame(9, 0.9)
      const leaf = (x: number, y: number, angle: number, size: number) => {
        g.save()
        g.translate(x, y)
        g.rotate(angle)
        g.beginPath()
        g.moveTo(0, 0)
        g.quadraticCurveTo(size * 0.45, -size * 0.38, size, 0)
        g.quadraticCurveTo(size * 0.45, size * 0.38, 0, 0)
        g.fill()
        g.restore()
      }
      const branch = () => {
        pen(main, 0.8)
        g.beginPath()
        g.moveTo(13, 13)
        g.bezierCurveTo(22, 24, 34, 24, 40, 17)
        g.bezierCurveTo(44, 12, 54, 13, 54, 19)
        g.bezierCurveTo(54, 24, 47, 24, 47, 19.5)
        g.stroke()
        dot(47, 19.5, 0.9)
        leaf(24, 20.5, -0.7, 8)
        leaf(32, 21, 0.75, 8)
        leaf(39, 18, 0.1, 9)
        g.beginPath()
        g.moveTo(54, 18)
        g.quadraticCurveTo(62, 14, 70, 13)
        g.stroke()
        leaf(61, 15, -0.75, 5)
        leaf(64, 14.4, 0.3, 6)
        pen(accent, 0.5)
        dot(31, 15.500, 1.1)
        dot(71.5, 12.9, 0.9)
      }
      corners(g, w, h, () => {
        branch()
        g.transform(0, 1, 1, 0, 0, 0) // the same again along the other edge
        branch()
        pen(main, 0.5)
        leaf(14, 14, Math.PI / 4, 13)
        // A flower on the corner itself.
        g.fillStyle = accent
        for (let i = 0; i < 8; i++) leaf(13, 13, (i * Math.PI) / 4, 6)
        g.fillStyle = main
        dot(13, 13, 1.5)
      })
      break
    }
    case 'wave': {
      frame(6, 0.6)
      frame(16, 0.6)
      edges(g, w, h, (length) => {
        const run = length - 32
        const turns = Math.round(run / 14)
        for (const [i, color] of [main, accent, main, accent].entries()) {
          pen(color, 0.35)
          g.beginPath()
          for (let x = 0; x <= run; x += 0.5) g.lineTo(16 + x, 11 + 3.8 * Math.sin((x / run) * turns * Math.PI * 2 + (i * Math.PI) / 2))
          g.stroke()
        }
      })
      corners(g, w, h, () => {
        pen(accent, 0.35)
        g.strokeRect(6, 6, 10, 10)
        g.translate(11, 11)
        for (let i = 0; i < 6; i++) {
          g.beginPath()
          g.ellipse(0, 0, 4.4, 1.7, (i * Math.PI) / 6, 0, Math.PI * 2)
          g.stroke()
        }
        g.fillStyle = main
        dot(0, 0, 1.1)
      })
      break
    }
    case 'key': {
      g.lineCap = 'butt'
      g.lineJoin = 'miter'
      frame(5.5, 0.6, accent)
      frame(16.5, 0.6, accent)
      edges(g, w, h, (length) => {
        pen(main, 0.9)
        const run = length - 33
        const n = Math.round(run / 8)
        const k = run / n / 8
        g.beginPath()
        for (let i = 0; i < n; i++) {
          const x = 16.5 + (run * i) / n
          const at = (a: number, b: number) => g.lineTo(x + a * k, 7.5 + b)
          if (i === 0) g.moveTo(x, 14.5)
          at(0, 14.5 - 7.5)
          at(0, 0)
          at(6, 0)
          at(6, 5)
          at(2.2, 5)
          at(2.2, 2.4)
          at(4, 2.4)
          g.moveTo(x, 14.5)
          at(8, 7)
        }
        g.stroke()
      })
      corners(g, w, h, () => {
        pen(main, 0.9)
        g.strokeRect(7.5, 7.5, 7, 7)
        g.fillStyle = accent
        g.fillRect(9.5, 9.5, 3, 3)
      })
      break
    }
    case 'ribbon':
      frame(8, 0.5)
      for (const turn of [0, 1]) {
        g.save()
        if (turn) {
          g.translate(w, h)
          g.rotate(Math.PI)
        }
        // From the outside in, each band covers the corner of the one before it.
        for (const [size, color] of [[62, accent], [56, layout.background], [53, main], [30, accent], [26, main]] as const) {
          g.fillStyle = color
          g.beginPath()
          g.moveTo(0, 0)
          g.lineTo(size, 0)
          g.lineTo(0, size)
          g.fill()
        }
        g.restore()
      }
      break
  }
  g.restore()
}
