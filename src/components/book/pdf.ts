import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import rendererUrl from 'pdfjs-dist/legacy/build/pdf.renderer.min.mjs?worker&url'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&url'

// Reading the file and drawing its pages both happen off the main thread, so turning a page stays smooth.
GlobalWorkerOptions.workerSrc = workerUrl
GlobalWorkerOptions.rendererSrc = rendererUrl

const KEEP = 14 // drawn pages kept in memory
const MOST_PIXELS = 8_000_000 // of one page, which phones can still hold

type Picture = { url: string; width: number }

/** An open PDF. It fetches only the parts it needs, and draws only the pages it is asked for. */
export class Pdf {
  /** Width divided by height of an ordinary page. */
  ratio = 1
  pages = 0
  private task: PDFDocumentLoadingTask
  private doc!: PDFDocumentProxy
  private pictures = new Map<number, Picture>() // the one used longest ago comes first
  private failed = new Set<number>()
  private wanted: number[] = []
  private width = 0
  private isWorking = false
  private isClosed = false
  private listeners = new Set<() => void>()

  constructor(address: string) {
    const assets = `${window.location.origin}/pdfjs/` // copied there by vite.config.ts
    this.task = getDocument({
      url: address,
      rangeChunkSize: 256 * 1024,
      disableStream: true,
      disableAutoFetch: true,
      cMapUrl: `${assets}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${assets}standard_fonts/`,
      wasmUrl: `${assets}wasm/`,
      iccUrl: `${assets}iccs/`,
    })
  }

  async open(): Promise<void> {
    this.doc = await this.task.promise
    this.pages = this.doc.numPages
    // The first page is often a cover of another shape.
    const page = await this.doc.getPage(Math.min(2, this.pages))
    const { width, height } = page.getViewport({ scale: 1 })
    this.ratio = Math.min(3, Math.max(1 / 3, width / height))
  }

  close(): void {
    this.isClosed = true
    this.wanted = []
    this.listeners.clear()
    for (const { url } of this.pictures.values()) URL.revokeObjectURL(url)
    this.pictures.clear()
    void this.task.destroy()
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** The address of the drawn page, "" when it could not be drawn, or undefined while it is not ready. */
  picture(page: number): string | undefined {
    return this.pictures.get(page)?.url ?? (this.failed.has(page) ? '' : undefined)
  }

  /** Draw these pages, the first one first. `width` is of a whole page on the screen, in CSS pixels. */
  show(pages: number[], width: number): void {
    this.wanted = pages
    this.width = Math.ceil(width * Math.min(window.devicePixelRatio || 1, 2))
    for (const page of [...pages].reverse()) {
      this.failed.delete(page)
      const picture = this.pictures.get(page)
      if (!picture) continue
      this.pictures.delete(page)
      this.pictures.set(page, picture)
    }
    void this.work()
  }

  /** The words on a page, for screen readers. */
  async text(page: number): Promise<string> {
    const { items } = await (await this.doc.getPage(page)).getTextContent()
    return items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : '')).join('')
  }

  private async work(): Promise<void> {
    if (this.isWorking) return
    this.isWorking = true
    for (;;) {
      const next = this.wanted.find((n) => !this.failed.has(n) && (this.pictures.get(n)?.width ?? 0) < this.width)
      if (next === undefined || this.isClosed) break
      const width = this.width
      try {
        const url = await this.draw(next, width)
        if (this.isClosed) URL.revokeObjectURL(url)
        else this.keep(next, { url, width })
      } catch (error) {
        if (this.isClosed) break
        console.error(`Page ${next} could not be drawn`, error)
        this.failed.add(next)
      }
      for (const listener of this.listeners) listener()
    }
    this.isWorking = false
  }

  private keep(page: number, picture: Picture): void {
    const old = this.pictures.get(page)
    // The old picture is still on the screen until the new one takes its place.
    if (old) setTimeout(() => URL.revokeObjectURL(old.url), 1000)
    this.pictures.delete(page)
    this.pictures.set(page, picture)
    for (const [n, { url }] of this.pictures) {
      if (this.pictures.size <= KEEP) break
      if (this.wanted.includes(n)) continue
      URL.revokeObjectURL(url)
      this.pictures.delete(n)
    }
  }

  /** As a picture and not a canvas: the page being turned is a copy, and a copied canvas is empty. */
  private async draw(number: number, width: number): Promise<string> {
    const page = await this.doc.getPage(number)
    const whole = page.getViewport({ scale: 1 })
    // Pages of another shape are fitted inside the same sheet of paper.
    const fitted = Math.min(width / whole.width, width / this.ratio / whole.height)
    const scale = Math.min(fitted, Math.sqrt(MOST_PIXELS / (whole.width * whole.height)))
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.floor(viewport.width))
    canvas.height = Math.max(1, Math.floor(viewport.height))
    try {
      await page.render({ canvas, viewport }).promise
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.93))
      if (!blob) throw new Error('The browser is out of memory.')
      return URL.createObjectURL(blob)
    } finally {
      canvas.width = canvas.height = 0 // Safari frees the memory only then
      page.cleanup()
    }
  }
}

/** What went wrong, in words for a reader. */
export function problemWith(error: unknown): string {
  const { name = '', status = 0 } = (error ?? {}) as { name?: string; status?: number }
  if (name === 'PasswordException') return 'This book has a password, so it cannot be shown here. Tell your academy.'
  if (name === 'InvalidPDFException') return 'This book is damaged and cannot be opened. Tell your academy.'
  if (status === 404 || status === 403) return 'This book is not available to you now.'
  return 'The book could not be loaded. Check your connection and try again.'
}
