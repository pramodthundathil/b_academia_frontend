import { useEffect } from 'react'
import { when } from '../../lib/format'
import { useApi } from '../../lib/query'
import type { MyLiveClass, Page } from '../../lib/types'

const EVERY = 60_000

/** Some of the course's classes. Looks again every minute, so a class that starts appears. */
export function useOpenClasses(courseId: string, filter: string, size: number) {
  const query = useApi<Page<MyLiveClass>>(`/learn/courses/${courseId}/live-classes/?${filter}&page_size=${size}`)
  const { refetch } = query
  useEffect(() => {
    const timer = setInterval(() => !document.hidden && void refetch(), EVERY)
    return () => clearInterval(timer)
  }, [refetch])
  return query
}

export const classNote = (lc: MyLiveClass) => [when(lc.scheduled_at), lc.topic_title].filter(Boolean).join(' · ')

export const classAction = (lc: MyLiveClass) => (lc.can_join ? 'Join' : lc.status === 'ended' && lc.recording ? 'Watch' : 'Open')
