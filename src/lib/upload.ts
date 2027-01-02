import { ApiError, api } from './api'
import type { Material } from './types'

type Started = { id: string; chunk_size: number }
type Progress = { received: number; ready: boolean }

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

async function sendChunks(
  id: string,
  chunkSize: number,
  file: File,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
) {
  try {
    let sent = 0
    let failures = 0
    for (let ready = false; !ready; ) {
      signal.throwIfAborted()
      try {
        const piece = file.slice(sent, sent + chunkSize)
        const answer = await api.put<Progress>(`/materials/${id}/chunk/?offset=${sent}`, new Blob([piece]))
        sent = answer.received
        ready = answer.ready
        failures = 0
        onProgress(sent / file.size)
      } catch (error) {
        const passing = error instanceof ApiError && (error.status === 0 || error.status >= 500)
        if (!passing || ++failures > 5) throw error
        await wait(1000 * 2 ** failures)
      }
    }
  } catch (error) {
    await api.delete(`/materials/${id}/`).catch(() => {}) // the server also clears it after a day
    throw error
  }
}

/**
 * Send a file in small pieces, so a lost connection never means starting a large video again.
 * Cancelling, or any lasting problem, removes what was sent.
 */
export async function uploadFile(
  file: File,
  about: { course: string; topic?: string; kind: 'recording' | 'reference'; duration_seconds?: number; title?: string; description?: string; status?: Material['status'] },
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
) {
  const { id, chunk_size } = await api.post<Started>('/materials/', { ...about, file_name: file.name, size: file.size })
  await sendChunks(id, chunk_size, file, onProgress, signal)
  return id
}

/** Put a new PDF in place of one. Students keep the old one until all of the new one has arrived. */
export async function replaceFile(material: string, file: File, onProgress: (fraction: number) => void, signal: AbortSignal) {
  const { id, chunk_size } = await api.post<Started>(`/materials/${material}/replace/`, { file_name: file.name, size: file.size })
  await sendChunks(id, chunk_size, file, onProgress, signal)
}

export function uploadCover(material: string, file: File) {
  const body = new FormData()
  body.append('file', file)
  return api.put(`/materials/${material}/cover/`, body)
}

/** Save what was chosen for the picture of a course: a new file, or empty to remove it. */
export async function saveCourseImage(course: string, chosen: string | File, before = '') {
  if (chosen instanceof File) {
    const body = new FormData()
    body.append('file', chosen)
    await api.put(`/courses/${course}/image/`, body)
  } else if (!chosen && before) await api.delete(`/courses/${course}/image/`)
}

/** Upload and save a live class recording directly to the live class and its topic. */
export async function uploadLiveRecording(
  liveClassId: string,
  file: File,
  title: string,
  durationSeconds: number,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
) {
  const { id, chunk_size } = await api.post<Started>(`/live-classes/${liveClassId}/recording/`, {
    title,
    file_name: file.name,
    size: file.size,
    duration_seconds: durationSeconds,
  })
  await sendChunks(id, chunk_size, file, onProgress, signal)
  return id
}

/** Length of a video in whole seconds, or 0 when this browser cannot read it. */
export function videoLength(file: File): Promise<number> {
  return new Promise((done) => {
    const video = document.createElement('video')
    const finish = (seconds: number) => {
      clearTimeout(timer)
      URL.revokeObjectURL(video.src)
      done(Number.isFinite(seconds) ? Math.round(seconds) : 0)
    }
    const timer = setTimeout(() => finish(0), 5000)
    video.preload = 'metadata'
    video.onloadedmetadata = () => finish(video.duration)
    video.onerror = () => finish(0)
    video.src = URL.createObjectURL(file)
  })
}
