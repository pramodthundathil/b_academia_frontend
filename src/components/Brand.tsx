/** The B of B Academia, from the brand kit. */
export function Mark({ className = 'size-9' }: { className?: string }) {
  return <img src="/bacademia-icon.svg" alt="" width={36} height={36} className={`shrink-0 ${className}`} />
}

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

/** A cover drawn from the three pieces of the B. A course always gets the same one. */
export function Cover({ title, className = 'h-28' }: { title: string; className?: string }) {
  const n = sum(title)
  const [back, one, two] = COVERS[n % COVERS.length]
  const turn = (n >> 3) % 2 ? 180 : 0
  return (
    <svg viewBox="0 0 320 112" preserveAspectRatio="xMidYMid slice" aria-hidden className={`block w-full ${className}`} style={{ background: back }}>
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
  const initials = name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold ${TINTS[sum(name) % TINTS.length]} ${className}`}>
      {initials}
    </span>
  )
}
