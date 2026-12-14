import '../styles/certificate-fonts.css'
import { api } from './api'
import { paintBorder } from './borders'
import { date } from './format'
import type { CertificateLayout, CertificateLook, CertificatePaper, TextItem } from './types'

// Drawn in the browser, so names in any script come out right, and the design screen
// shows exactly what students download.

/** A4 in millimetres. */
export const PAGES = { landscape: [297, 210], portrait: [210, 297] } as const
export const FONTS: Record<TextItem['font'], { name: string; css: string; weights: [number, number] }> = {
  inter: { name: 'Plain (Inter)', css: 'Inter, system-ui, sans-serif', weights: [400, 600] },
  poppins: { name: 'Modern (Poppins)', css: 'Poppins, system-ui, sans-serif', weights: [600, 700] },
  montserrat: { name: 'Clean (Montserrat)', css: 'Montserrat, system-ui, sans-serif', weights: [400, 700] },
  serif: { name: 'Classic (Georgia)', css: 'Georgia, "Times New Roman", serif', weights: [400, 700] },
  merriweather: { name: 'Book (Merriweather)', css: 'Merriweather, Georgia, serif', weights: [400, 700] },
  playfair: { name: 'Elegant (Playfair)', css: '"Playfair Display", Georgia, serif', weights: [400, 700] },
  cormorant: { name: 'Fine (Cormorant)', css: '"Cormorant Garamond", Georgia, serif', weights: [400, 700] },
  cinzel: { name: 'Roman capitals (Cinzel)', css: 'Cinzel, Georgia, serif', weights: [400, 700] },
  vibes: { name: 'Handwriting (Great Vibes)', css: '"Great Vibes", cursive', weights: [400, 700] },
  dancing: { name: 'Casual script (Dancing)', css: '"Dancing Script", cursive', weights: [400, 700] },
  pirata: { name: 'Old English (Pirata)', css: '"Pirata One", Georgia, serif', weights: [400, 700] },
}
export const CASES: Record<NonNullable<TextItem['case']>, string> = {
  none: 'As typed',
  upper: 'CAPITAL LETTERS',
  lower: 'small letters',
  title: 'First Letter Of Each Word',
  sentence: 'First letter only',
  pascal: 'PascalCase',
  camel: 'camelCase',
}
/** One point, in millimetres. */
export const POINT = 25.4 / 72
export const LINE = 1.25
const POINTS = 1 / POINT
const DOTS = 8 // per millimetre in the download, about 200 per inch

/** What replaces {student}, {course} and the rest. */
export type Words = Record<'student' | 'course' | 'date' | 'number' | 'academy', string>
type Pictures = Record<string, HTMLImageElement>

const pictures = new Map<string, Promise<HTMLImageElement>>()

/** A picture stays loaded for as long as the app is open, as its link soon expires. */
export function picture(id: string, link: string): Promise<HTMLImageElement> {
  const known = pictures.get(id)
  if (known) return known
  const loading = new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image()
    image.onload = () => done(image)
    image.onerror = () => {
      pictures.delete(id)
      fail(new Error('A picture on the certificate could not be loaded. Please try again.'))
    }
    image.src = link
  })
  pictures.set(id, loading)
  return loading
}

/** The fonts a design uses. */
export function fontsOf(layout: CertificateLayout): string[] {
  const used = layout.items.flatMap((i) => (i.type === 'text' ? [`${FONTS[i.font].weights[i.bold ? 1 : 0]} 20px ${FONTS[i.font].css}`] : []))
  return [...new Set(used)].sort()
}

export const loadFonts = (fonts: string[]) => Promise.all(fonts.map((f) => document.fonts.load(f)))

/** Draw the whole page. `scale` is dots per millimetre. */
export function paint(g: CanvasRenderingContext2D, layout: CertificateLayout, words: Words, images: Pictures, scale: number) {
  const [across, down] = PAGES[layout.page]
  g.setTransform(scale, 0, 0, scale, 0, 0)
  g.fillStyle = layout.background
  g.fillRect(0, 0, across, down)
  const border = () => paintBorder(g, layout, across, down)
  // A picture that fills the page goes under the border, everything else over it.
  const first = layout.items[0]
  const filled = first?.type === 'image' && first.x <= 0 && first.y <= 0 && first.x + first.w >= across && first.y + first.h >= down
  if (!filled) border()
  layout.items.forEach((item, i) => {
    if (item.type === 'shape') {
      g.fillStyle = item.color
      g.fillRect(item.x, item.y, item.w, item.h)
    } else if (item.type === 'image') {
      const image = images[item.image]
      if (image) {
        // A background covers the page; anything else keeps its shape inside its box.
        const fit = filled && i === 0 ? Math.max : Math.min
        const k = fit(item.w / image.naturalWidth, item.h / image.naturalHeight)
        const [w, h] = [image.naturalWidth * k, image.naturalHeight * k]
        g.save()
        g.beginPath()
        g.rect(item.x, item.y, item.w, item.h)
        g.clip()
        g.drawImage(image, item.x + (item.w - w) / 2, item.y + (item.h - h) / 2, w, h)
        g.restore()
      }
    } else write(g, item, words)
    if (filled && i === 0) border()
  })
}

function recase(text: string, how: TextItem['case']): string {
  const first = (word: string) => word.charAt(0).toLocaleUpperCase() + word.slice(1)
  const joined = (line: string) => (line.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map((w) => first(w.toLocaleLowerCase())).join('')
  switch (how) {
    case 'upper':
      return text.toLocaleUpperCase()
    case 'lower':
      return text.toLocaleLowerCase()
    case 'title': {
      // "ANITA RAO" becomes "Anita Rao", but "MBA basics" keeps its MBA.
      const all = text === text.toLocaleUpperCase() ? text.toLocaleLowerCase() : text
      return all.replace(/\p{L}[\p{L}\p{M}'’]*/gu, first)
    }
    case 'sentence':
      return first(text.toLocaleLowerCase())
    case 'pascal':
      return text.split('\n').map(joined).join('\n')
    case 'camel':
      return text.split('\n').map((line) => joined(line).replace(/^./u, (c) => c.toLocaleLowerCase())).join('\n')
    default:
      return text
  }
}

/** Text goes onto more lines, then gets smaller, until it fits its box. */
function write(g: CanvasRenderingContext2D, item: TextItem, words: Words) {
  // The names from the academy's records follow the same capitals.
  const text = recase(item.text.replace(/\{(\w+)\}/g, (all, key) => words[key as keyof Words] ?? all), item.case)
  const font = FONTS[item.font]
  let size = item.size * POINT
  let lines: string[] = []
  for (; ; size *= 0.95) {
    g.font = `${item.italic ? 'italic ' : ''}${font.weights[item.bold ? 1 : 0]} ${size}px ${font.css}`
    lines = wrap(g, text, item.w)
    const fits = lines.length * size * LINE <= item.h + 0.01 && lines.every((l) => g.measureText(l).width <= item.w)
    if (fits || size < 1.4) break
  }
  g.fillStyle = item.color
  g.textAlign = item.align
  g.textBaseline = 'middle'
  const x = item.x + { left: 0, center: item.w / 2, right: item.w }[item.align]
  const top = item.y + (item.h - lines.length * size * LINE) / 2
  lines.forEach((line, i) => g.fillText(line, x, top + (i + 0.5) * size * LINE, item.w))
}

function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const lines = ['']
    for (const word of paragraph.split(' ')) {
      const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word
      if (!lines.at(-1) || g.measureText(longer).width <= width) lines[lines.length - 1] = longer
      else lines.push(word)
    }
    return lines
  })
}

/** Download the certificate as a PDF. The server refuses until the academy has issued it. */
export async function downloadCertificate(path: string) {
  const c = await api.get<CertificatePaper>(path)
  await save(c, { student: c.student_name, course: c.course_title, date: date(c.issued_at), number: c.number, academy: c.academy }, c.number)
}

/** Make the PDF and give it to the person. */
export async function save({ layout, images }: CertificateLook, words: Words, name: string) {
  const ids = new Set(layout.items.flatMap((i) => (i.type === 'image' ? [i.image] : [])))
  const loaded = Promise.all([...ids].map(async (id) => [id, await picture(id, images[id])] as const))
  const [found] = await Promise.all([loaded, loadFonts(fontsOf(layout))])
  const [across, down] = PAGES[layout.page]
  const canvas = document.createElement('canvas')
  canvas.width = across * DOTS
  canvas.height = down * DOTS
  paint(canvas.getContext('2d')!, layout, words, Object.fromEntries(found), DOTS)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92))
  if (!blob) throw new Error('The certificate could not be made. Please try again.')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(pdf(new Uint8Array(await blob.arrayBuffer()), across, down))
  link.download = `${name}.pdf`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

/** The smallest PDF that holds one picture filling one page. */
function pdf(image: Uint8Array<ArrayBuffer>, across: number, down: number): Blob {
  const text = new TextEncoder()
  const parts: Uint8Array<ArrayBuffer>[] = []
  const starts: number[] = []
  let size = 0
  const add = (piece: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof piece === 'string' ? text.encode(piece) : piece
    parts.push(bytes)
    size += bytes.length
  }
  const object = (head: string, stream?: string | Uint8Array<ArrayBuffer>) => {
    starts.push(size)
    add(`${starts.length} 0 obj\n${head}\n`)
    if (stream) {
      add('stream\n')
      add(stream)
      add('\nendstream\n')
    }
    add('endobj\n')
  }
  const [w, h] = [across, down].map((n) => Math.round(n * POINTS))
  const place = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`
  add('%PDF-1.4\n')
  object('<< /Type /Catalog /Pages 2 0 R >>')
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>`)
  object(`<< /Type /XObject /Subtype /Image /Width ${across * DOTS} /Height ${down * DOTS} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>`, image)
  object(`<< /Length ${place.length} >>`, place)
  const table = size
  add(`xref\n0 6\n0000000000 65535 f \n${starts.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`)
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}
