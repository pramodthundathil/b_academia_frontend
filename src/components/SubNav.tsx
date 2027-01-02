import type { ReactNode } from 'react'
import { createContext, useContext, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import type { IconName } from './icons'
import { Icon } from './icons'

/** The strip under the top bar. The shell makes the space; a course page fills it. */
export const SubNavPlace = createContext<HTMLElement | null>(null)

type Props = {
  tabs: { label: string; to: string; active: boolean; icon?: IconName }[]
  children?: ReactNode
}

export function SubNav({ tabs, children }: Props) {
  const place = useContext(SubNavPlace)
  const strip = useRef<HTMLElement>(null)
  const here = tabs.find((t) => t.active)?.to
  // On a phone the row is wider than the screen: bring the current one into view.
  useEffect(() => {
    const tab = strip.current?.querySelector<HTMLElement>('[aria-current=page]')
    if (tab) strip.current!.scrollLeft = tab.offsetLeft - strip.current!.offsetLeft - 24
  }, [here, place])
  if (!place) return null
  return createPortal(
    <div className="border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 px-4 sm:px-6 lg:px-8">
        <nav ref={strip} aria-label="Course" className="-mb-px flex max-w-full flex-1 gap-1 overflow-x-auto [scrollbar-width:thin]">
          {tabs.map((t) => (
            <Link key={t.to} to={t.to} aria-current={t.active ? 'page' : undefined} className={`flex min-h-12 items-center gap-2 border-b-2 px-2.5 font-medium whitespace-nowrap ${t.active ? 'border-brand text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}>
              {t.icon && <Icon name={t.icon} className={`size-[18px] md:max-xl:hidden ${t.active ? 'text-brand' : ''}`} />}
              {t.label}
            </Link>
          ))}
        </nav>
        {children}
      </div>
    </div>,
    place,
  )
}
