import { useCallback, useEffect, useRef, useState } from 'react'
import { messageOf } from '../../lib/api'
import type { ReadingProgress, ReadingUpdate, SaveReading } from '../../lib/types'

const EVERY = 30_000
const MOST_SECONDS = 60 // the server takes no more in one report

/** Keeps a student's page and reading time: now and then, when the reader is hidden, and when it closes. */
export function useReading(save: SaveReading | undefined, before: ReadingProgress | null | undefined) {
  const [progress, setProgress] = useState(before)
  const [isKnown, setKnown] = useState(!save) // where they stopped, also on another device
  const [problem, setProblem] = useState('')
  const saver = useRef(save)
  useEffect(() => {
    saver.current = save
  })
  const page = useRef(0) // 0 until they are shown one
  const savedPage = useRef(0)
  const since = useRef(0)
  const line = useRef<Promise<unknown>>(Promise.resolve()) // one report at a time, in order

  const send = useCallback((update: ReadingUpdate, closing = false): Promise<void> => {
    if (!saver.current) return Promise.resolve()
    const seconds = document.hidden && !closing ? 0 : Math.min(MOST_SECONDS, Math.floor((Date.now() - since.current) / 1000))
    since.current = Date.now()
    const now = page.current
    const report = { ...update, seconds, ...(now && now !== savedPage.current && { page: now }) }
    const work = async () => {
      try {
        const next = await saver.current!(report, closing)
        if (now) savedPage.current = now
        setProgress(next)
        setProblem('')
      } catch (error) {
        since.current -= seconds * 1000 // counted again next time
        setProblem(`Your page is not saved yet. ${messageOf(error)}`)
      }
    }
    // A page that is going away cannot wait for its turn.
    const sent = closing ? work() : line.current.then(work)
    line.current = sent
    return sent
  }, [])

  useEffect(() => {
    since.current = Date.now()
    if (saver.current) void send({}).then(() => setKnown(true))
    const timer = setInterval(() => !document.hidden && void send({}), EVERY)
    const hide = () => {
      if (document.hidden) void send({}, true)
      else since.current = Date.now()
    }
    const leave = () => void send({}, true)
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', leave)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', leave)
    }
  }, [send])

  const reached = useCallback((to: number) => {
    page.current = to
  }, [])
  return { progress, isKnown, problem, send, reached }
}
