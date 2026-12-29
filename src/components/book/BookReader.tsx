import type { KeyboardEvent, PointerEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'
import type { Material, SaveReading } from '../../lib/types'
import { Icon } from '../icons'
import type { FlipHandle } from './FlipBook'
import { FlipBook } from './FlipBook'
import { fit, visible, wanted, ZOOMS } from './layout'
import { Pdf, problemWith } from './pdf'
import { useReading } from './useReading'

type Props = {
  material: Material
  onClose: () => void
  /** Keeps a student's place. Leave out for people who are only looking. */
  onRead?: SaveReading
  /** Inside our mobile app, which already gives it the whole screen. */
  inApp?: boolean
}

const BUTTON = 'inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-white transition hover:bg-white/15 focus-visible:outline-white disabled:opacity-35 disabled:hover:bg-transparent sm:size-10'

/** A PDF as a book: two pages side by side that turn like paper, or one page on a phone. */
export default function BookReader({ material, onClose, onRead, inApp }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const screen = useRef<HTMLDivElement>(null) // a dialog itself may not fill the screen
  const { progress, isKnown, problem, send, reached } = useReading(onRead, material.progress)
  const [attempt, setAttempt] = useState(0)
  const [pdf, setPdf] = useState<Pdf | null>(null)
  const [failure, setFailure] = useState('')
  const [isFull, setFull] = useState(false)
  // Kept from the start, so that refreshing the page's data never opens the book again.
  const [address] = useState(material.link)
  const lastPage = useRef(0)
  const [percent, setPercent] = useState(0) // of the pages up to the open one
  const [resume, setResume] = useState(0) // where they were, when the book is loaded again

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    const change = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', change)
    return () => {
      document.removeEventListener('fullscreenchange', change)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      element.close()
    }
  }, [])

  const isStudent = !!onRead
  useEffect(() => {
    let isOpen = true
    let book: Pdf | undefined
    const open = async () => {
      // Links to files stop working after some hours. Trying again gets a new one.
      const link = attempt && isStudent ? (await api.get<Material>(`/learn/materials/${material.id}/`)).link : address
      if (!isOpen) return
      book = new Pdf(link)
      await book.open()
      if (isOpen) setPdf(book)
    }
    open().catch((error) => {
      if (!isOpen) return
      console.error('The book could not be opened', error)
      setFailure(problemWith(error))
    })
    return () => {
      isOpen = false
      book?.close()
    }
  }, [attempt, address, isStudent, material.id])

  const again = () => {
    setResume(lastPage.current)
    setPdf(null)
    setFailure('')
    setAttempt((n) => n + 1)
  }
  const isClosing = useRef(false)
  const close = async () => {
    if (isClosing.current) return
    isClosing.current = true
    // Never keep them waiting long for the last save.
    await Promise.race([send({}, true), new Promise((done) => setTimeout(done, 1500))])
    onClose()
  }
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void screen.current?.requestFullscreen().catch(() => {})
  }

  return (
    <dialog
      ref={dialog}
      aria-label={`Reading ${material.title}`}
      onCancel={(event) => {
        event.preventDefault()
        void close()
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden p-0"
    >
      <div ref={screen} className="book-desk flex h-full flex-col">
        <header className="flex items-center gap-1 bg-black/25 px-3 py-1.5 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base">{material.title}</h2>
            {problem ? (
              <p role="alert" className="truncate text-xs text-[#ffc9c9]">{problem}</p>
            ) : (
              onRead && <p className="truncate text-xs text-white/75">{progress?.completed ? 'Read' : `${Math.max(progress?.percent ?? 0, percent)}% read`}</p>
            )}
          </div>
          {onRead && (
            <>
              {!progress?.completed && (
                <button type="button" className="min-h-11 shrink-0 rounded-xl px-3 font-medium hover:bg-white/15 focus-visible:outline-white sm:min-h-10" onClick={() => void send({ complete: true })}>
                  Mark as read
                </button>
              )}
              <button type="button" aria-label="Bookmark" title="Bookmark" aria-pressed={!!progress?.bookmarked} className={`${BUTTON} ${progress?.bookmarked ? 'text-[#ffb59e]' : 'opacity-70'}`} onClick={() => void send({ bookmarked: !progress?.bookmarked })}>
                <Icon name="bookmark" />
              </button>
            </>
          )}
          <button type="button" aria-label="Exit reader" title="Exit reader" className={BUTTON} onClick={() => void close()}>
            <Icon name="close" />
          </button>
        </header>
        {failure ? (
          <div role="alert" className="m-auto max-w-sm space-y-4 p-6 text-center">
            <Icon name="alert" className="mx-auto size-10" />
            <p>{failure}</p>
            <button type="button" className="btn-plain text-ink" onClick={again}>Try again</button>
          </div>
        ) : pdf && isKnown ? (
          <Open
            key={attempt}
            pdf={pdf}
            title={material.title}
            cover={material.cover}
            start={resume || progress?.position || 1}
            onPage={(page) => {
              lastPage.current = page
              setPercent(Math.floor((page * 100) / pdf.pages))
              reached(page)
            }}
            again={again}
            full={inApp || !document.fullscreenEnabled ? undefined : { isFull, toggle: toggleFull }}
          />
        ) : (
          <div role="status" className="m-auto flex flex-col items-center gap-4 p-6">
            <span className="size-10 animate-spin rounded-full border-[3px] border-white/25 border-t-white" />
            Opening the book…
          </div>
        )}
      </div>
    </dialog>
  )
}

type OpenProps = {
  pdf: Pdf
  title: string
  cover: string
  /** The page to open at. */
  start: number
  onPage: (page: number) => void
  again: () => void
  full?: { isFull: boolean; toggle: () => void }
}

function Open({ pdf, title, cover, start, onPage, again, full }: OpenProps) {
  const [front] = useState(cover) // each new link to the same picture must not load it again
  const extra = front ? 1 : 0
  const leaves = pdf.pages + extra
  const leafOf = (page: number) => Math.min(Math.max(page, 1), pdf.pages) - 1 + extra
  const [first] = useState(() => (start <= 1 ? 0 : leafOf(start)))
  const [leaf, setLeaf] = useState(first)
  const [zoom, setZoom] = useState(1)
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null)
  const [words, setWords] = useState('')
  const desk = useRef<HTMLDivElement>(null)
  const book = useRef<FlipHandle>(null)

  useEffect(() => {
    const element = desk.current!
    const measure = () => {
      const style = getComputedStyle(element)
      const width = element.offsetWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const height = element.offsetHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      if (width > 0 && height > 0) setRoom((old) => (old?.width === width && old.height === height ? old : { width, height }))
    }
    const watch = new ResizeObserver(measure)
    watch.observe(element)
    measure()
    element.focus()
    return () => watch.disconnect()
  }, [])

  const size = room && fit(room, pdf.ratio, leaves, zoom)
  const isDouble = !!size?.isDouble
  const width = size?.width ?? 0
  const seen = visible(leaf, leaves, isDouble)
  const pages = seen.map((n) => n + 1 - extra).filter((n) => n > 0)
  const last = pages.at(-1) ?? 1

  const show = (at: number) => pdf.show(wanted(at, leaves, isDouble).map((n) => n + 1 - extra).filter((n) => n > 0), width)
  const showNow = useRef(show)
  useEffect(() => {
    showNow.current = show
  })
  useEffect(() => {
    if (width) showNow.current(leaf)
  }, [leaf, width, isDouble])

  const report = useRef(onPage)
  useEffect(() => {
    report.current = onPage
  })
  useEffect(() => {
    if (width) report.current(last)
  }, [last, width])

  const shown = pages.join()
  useEffect(() => {
    let isOpen = true
    const timer = setTimeout(async () => {
      const texts = await Promise.all(shown.split(',').filter(Boolean).map((n) => pdf.text(Number(n)))).catch(() => [])
      if (isOpen) setWords(texts.join('\n'))
    }, 600)
    return () => {
      isOpen = false
      clearTimeout(timer)
    }
  }, [pdf, shown])

  // Zooming keeps the same part of the page in the middle.
  const middle = useRef({ x: 0.5, y: 0 })
  const changeZoom = (step: number) => {
    const d = desk.current!
    middle.current = zoom === 1 ? { x: 0.5, y: 0 } : { x: (d.scrollLeft + d.clientWidth / 2) / d.scrollWidth, y: (d.scrollTop + d.clientHeight / 2) / d.scrollHeight }
    setZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(zoom) + step))])
  }
  useEffect(() => {
    const d = desk.current!
    d.scrollTo(middle.current.x * d.scrollWidth - d.clientWidth / 2, middle.current.y * d.scrollHeight - d.clientHeight / 2)
  }, [zoom])

  const goTo = (page: number) => {
    const to = leafOf(page)
    if (seen.includes(to)) return
    show(to) // draw it before the paper lands
    book.current?.goTo(to)
  }
  const isFirst = seen[0] === 0
  const isLast = seen.at(-1) === leaves - 1
  const next = () => !isLast && book.current?.next()
  const back = () => !isFirst && book.current?.back()

  const keys = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
    const action = { ArrowRight: next, PageDown: next, ArrowLeft: back, PageUp: back, Home: () => goTo(1), End: () => goTo(pdf.pages), '+': () => changeZoom(1), '=': () => changeZoom(1), '-': () => changeZoom(-1) }[e.key]
    if (!action) return
    e.preventDefault()
    action()
  }
  // The arrow keys work wherever the focus is.
  const press = useRef(keys)
  useEffect(() => {
    press.current = keys
  })
  useEffect(() => {
    const listen = (e: globalThis.KeyboardEvent) => press.current(e as unknown as KeyboardEvent)
    document.addEventListener('keydown', listen)
    return () => document.removeEventListener('keydown', listen)
  }, [])

  const drag = useRef<{ x: number; y: number } | null>(null)
  const pan = {
    onPointerDown: (e: PointerEvent) => {
      if (zoom > 1 && e.pointerType === 'mouse' && e.button === 0) drag.current = { x: e.clientX, y: e.clientY }
    },
    onPointerMove: (e: PointerEvent) => {
      if (!drag.current) return
      desk.current!.scrollBy(drag.current.x - e.clientX, drag.current.y - e.clientY)
      drag.current = { x: e.clientX, y: e.clientY }
    },
    onPointerUp: () => (drag.current = null),
    onPointerLeave: () => (drag.current = null),
  }

  return (
    <>
      <div ref={desk} tabIndex={-1} className={`flex min-h-0 flex-1 p-3 outline-none sm:p-6 ${zoom > 1 ? 'overflow-auto' : 'overflow-hidden'}`} {...pan}>
        <div className="m-auto">
          {size && <FlipBook ref={book} pdf={pdf} leaves={leaves} cover={front} title={title} size={size} start={first} isZoomed={zoom > 1} onTurn={setLeaf} />}
        </div>
      </div>
      <div className="sr-only" role="region" aria-label="Text of the open pages" aria-live="polite">{words}</div>
      <div role="toolbar" aria-label="Book" className="flex items-center justify-center gap-0.5 bg-black/25 px-2 py-1.5 sm:gap-2">
        <button type="button" aria-label="Zoom out" title="Zoom out" className={BUTTON} disabled={zoom === ZOOMS[0]} onClick={() => changeZoom(-1)}>
          <Icon name="zoomOut" />
        </button>
        <span className="w-11 text-center text-sm tabular-nums max-sm:hidden">{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label="Zoom in" title="Zoom in" className={BUTTON} disabled={zoom === ZOOMS.at(-1)} onClick={() => changeZoom(1)}>
          <Icon name="zoomIn" />
        </button>
        <span aria-hidden className="mx-1 h-6 w-px bg-white/20 sm:mx-2" />
        <button type="button" aria-label="Previous page" title="Previous page" className={BUTTON} disabled={isFirst} onClick={back}>
          <Icon name="back" />
        </button>
        <PageBox key={shown} pages={pages} total={pdf.pages} goTo={goTo} />
        <button type="button" aria-label="Next page" title="Next page" className={BUTTON} disabled={isLast} onClick={next}>
          <Icon name="next" />
        </button>
        <span aria-hidden className="mx-1 h-6 w-px bg-white/20 sm:mx-2" />
        {full && (
          <button type="button" aria-label={full.isFull ? 'Exit full screen' : 'Full screen'} title={full.isFull ? 'Exit full screen' : 'Full screen'} className={BUTTON} onClick={full.toggle}>
            <Icon name="full" />
          </button>
        )}
        <Trouble pdf={pdf} page={last} again={again} />
      </div>
    </>
  )
}

/** Shown when the open page could not be drawn, for example because the link to the file is too old. */
function Trouble({ pdf, page, again }: { pdf: Pdf; page: number; again: () => void }) {
  const [hasFailed, setFailed] = useState(false)
  useEffect(() => {
    const look = () => setFailed(pdf.picture(page) === '')
    look()
    return pdf.subscribe(look)
  }, [pdf, page])
  return hasFailed ? <button type="button" className="btn-plain text-ink" onClick={again}>Load again</button> : null
}

/** "34–35 of 100". Type a number to go there. */
function PageBox({ pages, total, goTo }: { pages: number[]; total: number; goTo: (page: number) => void }) {
  const now = pages.length > 1 ? `${pages[0]}–${pages[1]}` : String(pages[0] ?? 'Cover')
  const [text, setText] = useState(now)
  return (
    <form
      className="flex items-center gap-1.5 text-sm whitespace-nowrap tabular-nums"
      onSubmit={(e) => {
        e.preventDefault()
        const page = parseInt(text)
        if (page) goTo(page)
        setText(now)
        ;(document.activeElement as HTMLElement | null)?.blur()
      }}
    >
      <input
        aria-label={`Page, of ${total}`}
        inputMode="numeric"
        enterKeyHint="go"
        autoComplete="off"
        className="h-9 w-20 rounded-lg border border-white/25 bg-black/25 px-1 text-center text-base text-white focus:border-white focus:outline-none sm:text-sm"
        value={text}
        onFocus={(e) => e.target.select()}
        onBlur={() => setText(now)}
        onChange={(e) => setText(e.target.value)}
      />
      of {total}
    </form>
  )
}
