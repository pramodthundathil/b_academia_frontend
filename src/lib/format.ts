import type { LiveClassStatus } from './types'

let timeZone = 'Asia/Kolkata'
let currency = 'INR'

/** Set once after sign-in, from the academy's own settings. */
export function setAcademyFormat(zone: string, code: string) {
  timeZone = zone
  currency = code
}

export const date = (value: string | null): string =>
  value
    ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone })
    : '–'

export const money = (value: string | number, code = currency): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: code }).format(Number(value))

export const fileSize = (bytes: number): string => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  const mb = bytes / 1024 ** 2
  return mb < 1024 ? `${mb.toFixed(1)} MB` : `${(mb / 1024).toFixed(2)} GB`
}

export const label = (value: string): string => {
  const text = value.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Black or white text, whichever is easier to read on this colour. */
export function textOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.22 ? '#17142b' : '#fff'
}

/** For example: "1 video, 3 files". */
export function contents(videos: number, files: number): string {
  const part = (n: number, word: string) => (n ? [`${n} ${word}${n === 1 ? '' : 's'}`] : [])
  return [...part(videos, 'video'), ...part(files, 'file')].join(', ')
}

/** Seconds as 4:05 or 1:02:09. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const parts = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
  const shown = parts[0] ? parts : parts.slice(1)
  return shown.map((n, i) => (i ? String(n).padStart(2, '0') : n)).join(':')
}

/** Seconds as "1 h 20 min". */
export function spent(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  if (minutes < 1) return seconds > 0 ? 'Under a minute' : '–'
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

export function ago(value: string | null): string {
  if (!value) return 'Never'
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000)
  return days < 1 ? 'Within a day' : days < 30 ? `${days} day${days === 1 ? '' : 's'} ago` : date(value)
}

/** A date and time, in this device's own time zone, to match the date and time boxes. */
export const when = (value: string | null): string =>
  value ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '–'

/** Marks without needless zeros: "15.50" becomes "15.5". */
export const marks = (value: string | number | null): string => (value === null ? '–' : String(Number(value)))

/** The words of formatted text, for a short preview. */
export const words = (html: string): string =>
  html ? (new DOMParser().parseFromString(html.replace(/<\/(p|h\d|li|td)>/g, ' $&'), 'text/html').body.textContent ?? '').trim() : ''

/** When something must be done by: "Overdue since 22 Dec", "Due tomorrow, 11:50 am", "Due in 8 days, 11:50 am". */
export function due(value: string): { text: string; late: boolean } {
  const at = new Date(value)
  const day = at.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  if (at.getTime() < Date.now()) return { text: `Overdue since ${day}`, late: true }
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((midnight(at) - midnight(new Date())) / 86_400_000)
  const time = at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  return { text: `Due ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : days < 14 ? `in ${days} days` : day}, ${time}`, late: false }
}

/** The same for a day without a time, where the academy is: "Overdue since 22 Dec", "Due today". */
export function dueOn(value: string, now = new Date()): { text: string; late: boolean } {
  const day = (d: Date) => Date.parse(d.toLocaleDateString('en-CA', { timeZone }))
  const at = new Date(value)
  const days = Math.round((day(at) - day(now)) / 86_400_000)
  const shown = at.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone })
  if (days < 0) return { text: `Overdue since ${shown}`, late: true }
  return { text: `Due ${days === 0 ? 'today' : days === 1 ? 'tomorrow' : days < 14 ? `in ${days} days` : shown}`, late: false }
}

/** Marks the row or card of a class that is running now (green) or still to come (violet). */
export const liveMark = (status: LiveClassStatus) => (status === 'live' ? 'live-now' : status === 'scheduled' ? 'live-soon' : '')
