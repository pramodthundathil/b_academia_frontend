import type { KeyboardEvent, PointerEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { PAGES, fontsOf, loadFonts, paint, picture, type Words } from '../../lib/certificate'
import type { CertificateItem, CertificateLayout } from '../../lib/types'

type Props = {
  layout: CertificateLayout
  links: Record<string, string>
  words: Words
  chosen?: number | null
  /** Leave out to only show the page. */
  onChoose?: (index: number | null) => void
  onChange?: (index: number, more: Partial<CertificateItem>) => void
  onRemove?: (index: number) => void
}

const round = (n: number) => Math.round(n * 10) / 10
const nameOf = (i: CertificateItem) => (i.type === 'text' ? `Text: ${i.text || 'empty'}` : i.type === 'image' ? 'Picture' : i.type === 'table' ? 'Table of marks' : 'Line')

/** The page as it will print, with a box over each part to move it by. */
export function Stage({ layout, links, words, chosen, onChoose, onChange, onRemove }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; item: CertificateItem; resize: boolean } | null>(null)
  const [images, setImages] = useState<Record<string, HTMLImageElement>>({})
  const [loaded, setLoaded] = useState('')
  const fonts = fontsOf(layout).join('|')
  const [across, down] = PAGES[layout.page]
  const scale = onChoose ? 6 : 2

  useEffect(() => {
    let open = true
    void loadFonts(fonts ? fonts.split('|') : []).finally(() => open && setLoaded(fonts))
    return () => {
      open = false
    }
  }, [fonts])
  useEffect(() => {
    let open = true
    for (const [id, link] of Object.entries(links)) {
      picture(id, link).then(
        (image) => open && setImages((all) => (all[id] ? all : { ...all, [id]: image })),
        () => {}, // it shows as an empty box
      )
    }
    return () => {
      open = false
    }
  }, [links])
  useEffect(() => {
    const g = canvas.current?.getContext('2d')
    if (g) paint(g, layout, words, images, scale)
  }, [layout, words, images, loaded, scale])

  const down_ = (e: PointerEvent, index: number, resize: boolean) => {
    if (e.button !== 0) return
    e.stopPropagation()
    onChoose?.(index)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, item: layout.items[index], resize }
  }
  const move = (e: PointerEvent, index: number) => {
    const d = drag.current
    if (!d || !page.current) return
    e.stopPropagation()
    const k = across / page.current.getBoundingClientRect().width
    const [dx, dy] = [(e.clientX - d.x) * k, (e.clientY - d.y) * k]
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 3) return
    const { item } = d
    if (d.resize) {
      onChange?.(index, { w: round(Math.min(400, Math.max(item.type === 'shape' ? 0.4 : 5, item.w + dx))), h: round(Math.min(400, Math.max(item.type === 'shape' ? 0.4 : 4, item.h + dy))) })
      return
    }
    // Always leave a piece on the page, and catch on the middle.
    let x = Math.min(across - 4, Math.max(4 - item.w, item.x + dx))
    const y = Math.min(down - 4, Math.max(Math.min(0, 4 - item.h), item.y + dy))
    if (Math.abs(x + item.w / 2 - across / 2) < 1.5) x = (across - item.w) / 2
    onChange?.(index, { x: round(x), y: round(y) })
  }
  const stop = () => {
    drag.current = null
  }
  const key = (e: KeyboardEvent, index: number) => {
    const item = layout.items[index]
    const step = e.shiftKey ? 5 : 0.5
    const moves: Record<string, Partial<CertificateItem>> = {
      ArrowLeft: { x: round(Math.max(4 - item.w, item.x - step)) },
      ArrowRight: { x: round(Math.min(across - 4, item.x + step)) },
      ArrowUp: { y: round(Math.max(Math.min(0, 4 - item.h), item.y - step)) },
      ArrowDown: { y: round(Math.min(down - 4, item.y + step)) },
    }
    if (moves[e.key]) onChange?.(index, moves[e.key])
    else if (e.key === 'Delete' || e.key === 'Backspace') onRemove?.(index)
    else if (e.key === 'Escape') onChoose?.(null)
    else return
    e.preventDefault()
  }

  return (
    <div ref={page} className="relative overflow-hidden border border-line bg-white shadow-sm" style={{ aspectRatio: `${across} / ${down}` }} onPointerDown={() => onChoose?.(null)}>
      <canvas ref={canvas} width={across * scale} height={down * scale} className="block size-full" {...(onChoose ? { role: 'img', 'aria-label': 'Page preview' } : { 'aria-hidden': true })} />
      {onChoose &&
        layout.items.map((item, i) => (
          <div
            // Parts have no name of their own, only an order.
            // oxlint-disable-next-line no-array-index-key
            key={i}
            role="button"
            tabIndex={0}
            aria-label={nameOf(item)}
            aria-pressed={chosen === i}
            onFocus={() => onChoose(i)}
            onKeyDown={(e) => key(e, i)}
            onPointerDown={(e) => down_(e, i, false)}
            onPointerMove={(e) => move(e, i)}
            onPointerUp={stop}
            onPointerCancel={stop}
            className={`absolute cursor-move touch-none outline-offset-0 ${chosen === i ? 'outline-2 outline-violet' : 'hover:outline hover:outline-violet/60'}`}
            style={{ left: `${(item.x / across) * 100}%`, top: `${(item.y / down) * 100}%`, width: `${(item.w / across) * 100}%`, height: `${(item.h / down) * 100}%` }}
          >
            {/* Thin lines still need something to take hold of. */}
            <span className="absolute -inset-1" />
            {chosen === i && (
              <span
                onPointerDown={(e) => down_(e, i, true)}
                onPointerMove={(e) => move(e, i)}
                onPointerUp={stop}
                onPointerCancel={stop}
                className="absolute -right-2 -bottom-2 z-10 size-4 cursor-nwse-resize touch-none rounded-full border-2 border-white bg-violet"
              />
            )}
          </div>
        ))}
    </div>
  )
}
