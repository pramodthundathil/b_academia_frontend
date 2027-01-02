import '../styles/certificate-fonts.css'
import { api } from './api'
import { paintBorder } from './borders'
import { date, marks, textOn } from './format'
import type { CertificateLayout, CertificateLook, CertificatePaper, PaperMarks, TableColumn, TableItem, TextItem } from './types'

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

type Fill = 'student' | 'course' | 'date' | 'number' | 'academy'
type MarksFill = 'marks' | 'out_of' | 'percentage' | 'grade' | 'progress'
export type TableRow = Record<'name' | TableColumn, string>
/** What replaces {student}, {course} and the rest. A score card has marks too. */
export type Words = Record<Fill, string> & Partial<Record<MarksFill, string>> & { rows?: TableRow[] }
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
  const used = layout.items.flatMap((i) => {
    if (i.type !== 'text' && i.type !== 'table') return []
    const { weights, css } = FONTS[i.font]
    return (i.type === 'table' ? weights : [weights[i.bold ? 1 : 0]]).map((weight) => `${weight} 20px ${css}`)
  })
  return [...new Set(used)].sort()
}

export const loadFonts = (fonts: string[]) => Promise.all(fonts.map((f) => document.fonts.load(f)))

/** Draw a whole page. `scale` is dots per millimetre. Only a long table of marks needs more than one `page`. */
export function paint(g: CanvasRenderingContext2D, layout: CertificateLayout, words: Words, images: Pictures, scale: number, page = 0) {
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
    } else if (item.type === 'table') table(g, item, words.rows ?? [], page)
    else write(g, item, words)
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
  const fill = (all: string, key: string) => {
    const word = words[key as keyof Words]
    return typeof word === 'string' ? word : all
  }
  const text = recase(item.text.replace(/\{(\w+)\}/g, fill), item.case)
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

// --- the marks on a score card
export const COLUMNS: Record<TableColumn, { name: string; wide: number }> = {
  subject: { name: 'Subject', wide: 2 },
  marks: { name: 'Marks', wide: 1.2 },
  out_of: { name: 'Out of', wide: 1.2 },
  percent: { name: '%', wide: 1.2 },
  grade: { name: 'Grade', wide: 1.2 },
  result: { name: 'Result', wide: 2 },
}
const NAME_WIDE = 3
const NOT_MARKED = { '': 'Not taken', started: 'In progress', submitted: 'Being marked', marked: 'Marked' }

const rowHeight = (item: TableItem) => item.size * POINT * 2
/** Under the heading. */
const rowsThatFit = (item: TableItem) => Math.max(1, Math.floor(item.h / rowHeight(item) + 0.001) - 1)

/** Every row is printed: what does not fit goes on another page of the same design. */
export function pagesOf(layout: CertificateLayout, words: Words): number {
  const item = layout.items.find((i) => i.type === 'table')
  return item ? Math.max(1, Math.ceil((words.rows?.length ?? 0) / rowsThatFit(item))) : 1
}

function table(g: CanvasRenderingContext2D, item: TableItem, rows: TableRow[], page: number) {
  const font = FONTS[item.font]
  const size = item.size * POINT
  const high = rowHeight(item)
  const pad = size * 0.4
  const fit = rowsThatFit(item)
  const columns = [{ key: 'name' as const, name: 'Exam or assignment', wide: NAME_WIDE }, ...item.columns.map((key) => ({ key, ...COLUMNS[key] }))]
  const all = columns.reduce((sum, c) => sum + c.wide, 0)
  const line = (y: number, cells: Record<string, string>, color: string, bold: boolean) => {
    g.fillStyle = color
    g.font = `${font.weights[bold ? 1 : 0]} ${size}px ${font.css}`
    g.textBaseline = 'middle'
    g.textAlign = 'left'
    let x = item.x
    for (const c of columns) {
      const w = (c.wide / all) * item.w
      g.fillText(shorten(g, cells[c.key], w - pad * 2), x + pad, y + high / 2, Math.max(0.1, w - pad * 2))
      x += w
    }
  }
  g.fillStyle = item.head_color
  g.fillRect(item.x, item.y, item.w, high)
  line(item.y, Object.fromEntries(columns.map((c) => [c.key, c.name])), textOn(item.head_color), true)
  rows.slice(page * fit, (page + 1) * fit).forEach((row, i) => {
    const y = item.y + high * (i + 1)
    line(y, row, item.color, false)
    g.save()
    g.globalAlpha = 0.2
    g.fillStyle = item.color
    g.fillRect(item.x, y + high - 0.1, item.w, 0.2)
    g.restore()
  })
  const pages = Math.ceil(rows.length / fit)
  if (pages < 2) return
  g.fillStyle = item.color
  g.font = `${font.weights[0]} ${8 * POINT}px ${font.css}`
  g.textAlign = 'right'
  g.fillText(`Page ${page + 1} of ${pages}`, item.x + item.w, item.y - 2)
}

/** Letters may be squeezed a little, and only then cut. */
function shorten(g: CanvasRenderingContext2D, text: string, space: number): string {
  const width = space * 1.15
  if (g.measureText(text).width <= width) return text
  const letters = [...text]
  while (letters.length > 1 && g.measureText(`${letters.join('')}…`).width > width) letters.pop()
  return `${letters.join('').trimEnd()}…`
}

/** What a score card says, ready to print. */
export function marksWords(m: PaperMarks): Partial<Words> {
  const { all } = m.totals
  const row = (name: string, subject: string, s: PaperMarks['totals']['all'], result: string, outOf = '–'): TableRow => ({ name, subject, marks: s ? marks(s.marks) : '–', out_of: s ? marks(s.out_of) : outOf, percent: s ? marks(s.percent) : '–', grade: s?.grade ?? '–', result })
  return {
    marks: marks(all?.marks ?? null),
    out_of: marks(all?.out_of ?? null),
    percentage: all ? `${marks(all.percent)}%` : '–',
    grade: all?.grade ?? '–',
    progress: `${m.progress}%`,
    rows: [
      ...m.exams.map((e) => row(e.title, e.subjects.join(', ') || '–', e.score, e.passed === null ? NOT_MARKED[e.status] : e.passed ? 'Passed' : 'Not passed', marks(e.total_marks))),
      ...m.assignments.map((a) => row(`Assignments: ${a.title}`, a.title, a.score, a.score ? 'Marked' : 'Not marked')),
    ],
  }
}

/** Each page as a picture, ready to show, print or save. */
export type Sheets = { layout: CertificateLayout; pages: Blob[] }

/** Draw every page of a certificate or score card. The server refuses until the academy has issued it. */
export async function openPaper(path: string): Promise<Sheets & { name: string }> {
  const c = await api.get<CertificatePaper>(path)
  const words = { student: c.student_name, course: c.course_title, date: date(c.issued_at), number: c.number, academy: c.academy, ...(c.marks && marksWords(c.marks)) }
  return { ...(await draw(c, words)), name: c.number }
}

export async function draw({ layout, images }: CertificateLook, words: Words): Promise<Sheets> {
  const ids = new Set(layout.items.flatMap((i) => (i.type === 'image' ? [i.image] : [])))
  const loaded = Promise.all([...ids].map(async (id) => [id, await picture(id, images[id])] as const))
  const [found] = await Promise.all([loaded, loadFonts(fontsOf(layout))])
  const [across, down] = PAGES[layout.page]
  const canvas = document.createElement('canvas')
  canvas.width = across * DOTS
  canvas.height = down * DOTS
  const pages: Blob[] = []
  for (let page = 0; page < pagesOf(layout, words); page++) {
    paint(canvas.getContext('2d')!, layout, words, Object.fromEntries(found), DOTS, page)
    // One after another, as they share the canvas.
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92))
    if (!blob) throw new Error('The page could not be made. Please try again.')
    pages.push(blob)
  }
  return { layout, pages }
}

/** Give the person a PDF. */
export async function save({ layout, pages }: Sheets, name: string) {
  const [across, down] = PAGES[layout.page]
  const images = await Promise.all(pages.map(async (page) => new Uint8Array(await page.arrayBuffer())))
  const link = document.createElement('a')
  link.href = URL.createObjectURL(pdf(images, across, down))
  link.download = `${name}.pdf`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

/** Open the browser's print window with only these pages in it. */
export async function print({ layout, pages }: Sheets) {
  const [across, down] = PAGES[layout.page]
  const frame = document.createElement('iframe')
  frame.title = 'Print'
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0'
  document.body.append(frame)
  const inside = frame.contentDocument!
  const style = inside.createElement('style')
  // A little less than the page, so rounding never adds an empty one.
  style.textContent = `@page{size:${across}mm ${down}mm;margin:0}body{margin:0}img{display:block;width:${across}mm;height:${down - 0.5}mm;break-inside:avoid}img+img{break-before:page}`
  inside.head.append(style)
  const links = pages.map((page) => URL.createObjectURL(page))
  await Promise.all(
    links.map((link) => {
      const image = inside.createElement('img')
      image.src = link
      inside.body.append(image)
      return image.decode()
    }),
  )
  const view = frame.contentWindow!
  const clear = () => {
    frame.remove()
    links.forEach((link) => URL.revokeObjectURL(link))
  }
  // Some browsers say printing is over before they have read the page.
  view.addEventListener('afterprint', () => setTimeout(clear, 1000))
  view.focus()
  view.print()
}

/** The smallest PDF in which one picture fills each page. */
export function pdf(images: Uint8Array<ArrayBuffer>[], across: number, down: number): Blob {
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
  // Objects 1 and 2 are the list of pages. Then three for each page: itself, its picture, and where that goes.
  const first = (n: number) => 3 + n * 3
  add('%PDF-1.4\n')
  object('<< /Type /Catalog /Pages 2 0 R >>')
  object(`<< /Type /Pages /Kids [${images.map((_, n) => `${first(n)} 0 R`).join(' ')}] /Count ${images.length} >>`)
  images.forEach((image, n) => {
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /I ${first(n) + 1} 0 R >> >> /Contents ${first(n) + 2} 0 R >>`)
    object(`<< /Type /XObject /Subtype /Image /Width ${across * DOTS} /Height ${down * DOTS} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>`, image)
    object(`<< /Length ${place.length} >>`, place)
  })
  const table = size
  add(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`)
  add(`trailer\n<< /Size ${starts.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}
