import type { ReactNode } from 'react'
import { createContext, useContext, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import type { IconName } from './icons'
import { Icon } from './icons'
import { Menu } from './Menu'

/** The strip under the top bar. The shell makes the space; a course page fills it. */
export const SubNavPlace = createContext<HTMLElement | null>(null)

type Props = {
  title: string
  /** Other courses to switch to. */
  courses?: { id: string; title: string; to: string; note?: string }[]
  all: { label: string; to: string }
  tabs: { label: string; to: string; active: boolean; icon?: IconName }[]
  children?: ReactNode
}

export function SubNav({ title, courses = [], all, tabs, children }: Props) {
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
        <div className="max-w-full min-w-0 py-1 max-md:w-full md:max-w-60">
          <Menu name={`Course: ${title}. Change course`} className="min-h-11 font-display font-semibold hover:text-link" label={<span className="truncate">{title}</span>}>
            {courses.map((c) => (
              <Link key={c.id} to={c.to} aria-current={c.title === title ? 'true' : undefined} className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 hover:bg-canvas">
                <span className="min-w-0 break-words">
                  {c.title}
                  {c.note && <span className="block text-xs text-ink-2">{c.note}</span>}
                </span>
                {c.title === title && <Icon name="check" className="size-4 text-ok" />}
              </Link>
            ))}
            <Link to={all.to} className="mt-1 block rounded-lg border-t border-line px-3 py-2 font-medium text-link hover:bg-canvas">
              {all.label}
            </Link>
          </Menu>
        </div>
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
