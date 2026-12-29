import type { Ref } from 'react'
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import HTMLFlipBook from 'react-pageflip'
import type { Size } from './layout'
import { visible } from './layout'
import type { Pdf } from './pdf'

/** The parts we use of the library's own object. It has no types of its own here. */
type Flip = {
  flip: (leaf: number) => void
  flipNext: () => void
  flipPrev: () => void
  update: () => void
  destroy: () => void
  getSettings: () => { width: number; height: number; showPageCorners: boolean }
  getRender: () => Render
}
type Render = {
  finishAnimation: () => void
  render: (time: number) => void
  drawFrame: () => void
  leftPage: unknown
  rightPage: unknown
  flippingPage: unknown
  boundsRect: unknown
}
export type FlipHandle = { next: () => void; back: () => void; goTo: (leaf: number) => void }

type Props = {
  ref: Ref<FlipHandle>
  pdf: Pdf
  leaves: number
  /** The picture on the front, when the book has one of its own. */
  cover: string
  title: string
  size: Size
  start: number
  /** Dragging then moves the page about, and does not turn it. */
  isZoomed: boolean
  onTurn: (leaf: number) => void
}

const TURN = 800 // milliseconds

export function FlipBook({ ref, pdf, leaves, cover, title, size, start, isZoomed, onTurn }: Props) {
  const book = useRef<Flip | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const [first] = useState({ start, size })
  const [leaf, setLeaf] = useState(start)
  const [isReady, setReady] = useState(false)

  // The library keeps the first function it is given.
  const turned = useRef(onTurn)
  useEffect(() => {
    turned.current = onTurn
  })
  const [events] = useState(() => ({
    onInit: ({ object }: { object: Flip }) => {
      book.current = object
      rest(object.getRender())
      setReady(true)
    },
    onFlip: ({ data }: { data: number }) => {
      setLeaf(data)
      turned.current(data)
    },
  }))

  useImperativeHandle(ref, () => {
    // A turn that is still going on is finished first, or the library loses count.
    const now = () => {
      book.current?.getRender().finishAnimation()
      return book.current
    }
    return { next: () => now()?.flipNext(), back: () => now()?.flipPrev(), goTo: (to) => now()?.flip(to) }
  }, [])

  // A new size is given to the same book: starting it again would flicker.
  useLayoutEffect(() => {
    const flip = book.current
    const parent = box.current?.querySelector<HTMLElement>('.stf__parent')
    if (!isReady || !flip || !parent) return
    parent.style.minWidth = parent.style.minHeight = '0'
    Object.assign(flip.getSettings(), { width: size.width, height: size.height, showPageCorners: !isZoomed })
    flip.update()
  }, [isReady, size.width, size.height, size.isDouble, isZoomed])

  const isOpen = useRef(false)
  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
      // Later, because in development React closes and opens everything once.
      setTimeout(() => !isOpen.current && book.current && stop(book.current))
    }
  }, [])

  const pages = useMemo(
    () =>
      Array.from({ length: leaves }, (_, n) => {
        const page = cover ? n : n + 1
        return page === 0 ? <Cover key="cover" src={cover} title={title} /> : <Leaf key={page} pdf={pdf} page={page} />
      }),
    [leaves, cover, title, pdf],
  )

  const open = visible(leaf, leaves, size.isDouble)
  // A closed book lies in the middle, not to one side.
  const isAlone = size.isDouble && open.length === 1
  const shift = isAlone ? (leaf === 0 ? -size.width / 2 : size.width / 2) : 0
  const width = size.width * (size.isDouble ? 2 : 1)
  const hold = isZoomed ? (e: { stopPropagation: () => void }) => e.stopPropagation() : undefined
  return (
    <div
      ref={box}
      className={`book relative shrink-0 ${isReady ? '' : 'invisible'} ${isZoomed ? 'is-zoomed' : ''}`}
      style={{ width, height: size.height, transform: shift ? `translateX(${shift}px)` : undefined }}
      onMouseDownCapture={hold}
      onTouchStartCapture={hold}
    >
      <div aria-hidden className="book-bed" style={{ left: isAlone && leaf === 0 ? '50%' : 0, right: isAlone && leaf > 0 ? '50%' : 0 }} />
      <HTMLFlipBook
        className=""
        style={{ width, height: size.height }}
        startPage={first.start}
        size="fixed"
        width={first.size.width}
        height={first.size.height}
        minWidth={0}
        maxWidth={0}
        minHeight={0}
        maxHeight={0}
        autoSize={false}
        usePortrait
        showCover
        drawShadow
        maxShadowOpacity={0.45}
        flippingTime={window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : TURN}
        startZIndex={0}
        mobileScrollSupport
        clickEventForward
        useMouseEvents
        swipeDistance={30}
        showPageCorners
        disableFlipByClick={false}
        {...events}
      >
        {pages}
      </HTMLFlipBook>
    </div>
  )
}

/**
 * The library draws every page again 60 times a second, also when nothing moves, which empties the
 * battery of a phone with a long book open. A still book is now drawn once.
 */
function rest(render: Render) {
  const draw = render.drawFrame.bind(render)
  let drawn: unknown[] = []
  render.drawFrame = () => {
    const now = [render.leftPage, render.rightPage, render.boundsRect]
    if (!render.flippingPage && now.every((part, n) => part === drawn[n])) return
    draw()
    drawn = render.flippingPage ? [] : now
  }
}

/**
 * The library's `destroy` leaves its drawing loop running for as long as the tab is open. The loop asks
 * for its next frame straight after `render`, so the last `render` makes that one request do nothing.
 */
function stop(flip: Flip) {
  flip.getRender().render = () => {
    const ask = window.requestAnimationFrame
    window.requestAnimationFrame = () => {
      window.requestAnimationFrame = ask
      return 0
    }
  }
  flip.destroy()
}

// The library sets the class and style of these outer elements itself, so ours never change.
function Leaf({ ref, pdf, page }: { ref?: Ref<HTMLDivElement>; pdf: Pdf; page: number }) {
  const picture = useSyncExternalStore(pdf.subscribe, () => pdf.picture(page))
  return (
    <div ref={ref} className="book-leaf">
      {picture ? (
        <img src={picture} alt="" draggable={false} />
      ) : (
        <span className="book-wait">
          {picture === '' ? 'This page could not be shown.' : <span className="size-7 animate-spin rounded-full border-2 border-line border-t-violet" />}
          <span className="tabular-nums">{page}</span>
        </span>
      )}
    </div>
  )
}

function Cover({ ref, src, title }: { ref?: Ref<HTMLDivElement>; src: string; title: string }) {
  return (
    <div ref={ref} className="book-leaf">
      <img src={src} alt={`Cover of ${title}`} draggable={false} />
    </div>
  )
}
