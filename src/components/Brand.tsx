import { useState } from 'react'
import type { Me } from '../lib/types'

type Academy = Pick<Me['academy'], 'name' | 'logo'>

const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase()

/** The academy's own logo. Without one, or if it does not load, its initials in its colour. */
export function AcademyMark({ academy, className = '' }: { academy: Academy; className?: string }) {
  const [broken, setBroken] = useState('')
  if (academy.logo && academy.logo !== broken)
    return <img src={academy.logo} alt="" className={`h-9 w-auto max-w-24 shrink-0 object-contain ${className}`} onError={() => setBroken(academy.logo!)} />
  return (
    <span aria-hidden className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand font-display text-sm font-semibold text-on-brand ${className}`}>
      {initialsOf(academy.name)}
    </span>
  )
}

/** The academy's logo and name: the main branding of every portal. */
export function AcademyLockup({ academy, note, markClass }: { academy: Academy; note?: string; markClass?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5 text-left leading-tight">
      <AcademyMark academy={academy} className={markClass} />
      <span className="min-w-0">
        <span title={academy.name} className="block truncate font-display text-sm font-semibold">{academy.name}</span>
        {note && <span className="block truncate text-xs text-ink-2">{note}</span>}
      </span>
    </span>
  )
}

/** The platform's logo, for sign-in pages and the small "Powered by" line. */
export function Logo({ dark, className = 'h-8' }: { dark?: boolean; className?: string }) {
  return <img src={`/bacademia-logo-horizontal-${dark ? 'dark' : 'light'}.svg`} alt="B Academia" className={`w-auto ${className}`} />
}

const sum = (text: string) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)

const COVERS = [
  ['#4a26d9', '#8b6bff', '#ff7a93'],
  ['#17142b', '#6c47ff', '#ff7a93'],
  ['#6c47ff', '#efeaff', '#ff9fb1'],
  ['#ff7a93', '#ffd0d9', '#4a26d9'],
  ['#2c1a80', '#ff7a93', '#8b6bff'],
]

/** The course's own picture, always 16:9. Without one, or until it has loaded, a drawn cover. */
export function Cover({ title, image, className = '' }: { title: string; image?: string; className?: string }) {
  return (
    <span className={`relative block aspect-video w-full overflow-hidden ${className}`}>
      <Drawing title={title} />
      {image && <img src={image} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />}
    </span>
  )
}

/** Made from the three pieces of the B. A course always gets the same one. */
function Drawing({ title }: { title: string }) {
  const n = sum(title)
  const [back, one, two] = COVERS[n % COVERS.length]
  const turn = (n >> 3) % 2 ? 180 : 0
  return (
    <svg viewBox="0 0 320 112" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 size-full" style={{ background: back }}>
      <g transform={`translate(${215 + ((n >> 5) % 40)} ${46 + ((n >> 2) % 24)}) rotate(${turn}) scale(${2.5 + ((n >> 7) % 3) * 0.4}) translate(-28 -28)`}>
        <path d="M0 10 10 0h4v56H0z" fill={one} />
        <path d="M18 0h22a12 12 0 0 1 0 24H18z" fill={two} />
        <path d="M18 28h24a14 14 0 0 1 0 28H18z" fill={one} opacity=".75" />
      </g>
      <circle cx={30 + ((n >> 4) % 60)} cy={36 + ((n >> 6) % 40)} r={10 + ((n >> 8) % 10)} fill={two} opacity=".85" />
      <path d="M0 10 10 0h4v56H0z" transform={`translate(${90 + ((n >> 9) % 40)} 28)`} fill={one} opacity=".35" />
    </svg>
  )
}

const TINTS = ['bg-lilac text-link', 'bg-[#ffe7ec] text-[#9b1c3a]', 'bg-ok-bg text-ok', 'bg-warn-bg text-warn', 'bg-[#e3edff] text-[#1b4aa8]']

export function Avatar({ name, className = 'size-10 text-sm' }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold ${TINTS[sum(name) % TINTS.length]} ${className}`}>
      {initialsOf(name)}
    </span>
  )
}
