import { Suspense, useEffect, useId, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { leaves, useArrival } from '../lib/motion'
import { isBusy } from '../lib/query'
import { portalOf, signOut, useCan, useMe } from '../lib/session'
import { setSmallMenu, useStore } from '../lib/store'
import { warm } from '../routes/screens'
import { AcademyLockup, AcademyMark, Avatar } from './Brand'
import { Footer } from './Footer'
import { Icon } from './icons'
import { Menu } from './Menu'
import { NotificationsMenu } from './NotificationsMenu'
import type { Group, Item } from './nav'
import { hasTopMenu, isHere, useBottom, usePanel, useShortcuts } from './nav'
import { PanelSwitch } from './Panels'
import { SubNavPlace } from './SubNav'
import { act } from './toast'
import { Loading } from './ui'

const row = 'flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-canvas'
const signOutNow = () => act(signOut, 'Signed out')

function Busy() {
  return useStore(isBusy) ? <div aria-hidden className="busy" /> : null
}

/** The menu: down the side on a computer, in a drawer on a phone. */
function SideNav({ groups, small }: { groups: Group[]; small?: boolean }) {
  return (
    <nav aria-label="Main" className="space-y-5">
      {groups.map((g) =>
        g.icon && !small ? (
          <Fold key={g.label} group={g} />
        ) : (
          <div key={g.label}>
            {g.label && (small ? <hr className="mx-3 mb-4 border-line" /> : <p className="mb-1.5 px-3 text-xs font-medium text-ink-2">{g.label}</p>)}
            <SideLinks items={g.items} small={small} />
          </div>
        ),
      )}
    </nav>
  )
}

/** A group that opens and closes. Going to one of its pages opens it. */
function Fold({ group: g }: { group: Group }) {
  const { pathname } = useLocation()
  const inside = g.items.some((i) => isHere(i, pathname))
  const [open, setOpen] = useState(true)
  const id = useId()
  useEffect(() => {
    if (inside) setOpen(true)
  }, [inside, pathname])
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls={id} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left font-medium transition hover:bg-canvas hover:text-ink ${inside ? 'text-ink' : 'text-ink-2'}`} onClick={() => setOpen(!open)}>
        <Icon name={g.icon!} className={`size-5 ${inside ? 'text-brand' : ''}`} />
        <span className="min-w-0 flex-1 truncate">{g.label}</span>
        <Icon name="down" className={`size-4 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={id} hidden={!open} className="unfold mt-0.5 ml-5 border-l border-line pl-2">
        <SideLinks items={g.items} />
      </div>
    </div>
  )
}

function SideLinks({ items, small }: { items: Item[]; small?: boolean }) {
  const { pathname } = useLocation()
  return (
    <ul className="space-y-0.5">
      {items.map((i) => {
        const here = isHere(i, pathname)
        return (
          <li key={i.to}>
            <Link
              to={i.to}
              title={small ? i.label : undefined}
              aria-current={here ? 'page' : undefined}
              onPointerEnter={() => warm(i.to)}
              onFocus={() => warm(i.to)}
              className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium transition ${small ? 'justify-center' : ''} ${here ? 'bg-brand-soft text-ink' : 'text-ink-2 hover:bg-canvas hover:text-ink'}`}
            >
              {here && <span aria-hidden className="absolute inset-y-2 -left-3 w-1.5 rounded-r-full bg-brand" />}
              <Icon name={i.icon} className={`size-5 ${here ? 'text-brand' : ''}`} />
              <span className={small ? 'sr-only' : 'min-w-0 truncate'}>{i.label}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** The menu along the top. Anything in a group opens under its heading. */
function TopNav({ groups }: { groups: Group[] }) {
  const { pathname } = useLocation()
  const style = (here: boolean) => `relative flex h-16 items-center gap-2 px-3 font-medium whitespace-nowrap transition ${here ? 'text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-brand' : 'text-ink-2 hover:text-ink'}`
  const link = (i: Item) => {
    const here = isHere(i, pathname)
    return (
      <Link key={i.to} to={i.to} aria-current={here ? 'page' : undefined} onPointerEnter={() => warm(i.to)} onFocus={() => warm(i.to)} className={style(here)}>
        <Icon name={i.icon} className={`size-5 ${here ? 'text-brand' : ''}`} /> {i.label}
      </Link>
    )
  }
  return (
    <nav aria-label="Main" className="hidden items-center md:flex">
      {groups.map((g) =>
        !g.label || g.items.length === 1 ? (
          g.items.map(link)
        ) : (
          <Menu key={g.label} label={g.label} className={style(g.items.some((i) => isHere(i, pathname)))}>
            {g.items.map((i) => (
              <Link key={i.to} to={i.to} className={row}>
                <Icon name={i.icon} className="size-5 text-link" /> {i.label}
              </Link>
            ))}
          </Menu>
        ),
      )}
    </nav>
  )
}

function BottomBar({ items, top, onMore }: { items: Item[]; top: boolean; onMore?: () => void }) {
  const { pathname } = useLocation()
  const style = 'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-2 aria-[current]:text-ink'
  return (
    <nav aria-label="Quick" className={`fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white px-1 pb-[env(safe-area-inset-bottom)] ${top ? 'md:hidden' : 'lg:hidden'}`}>
      {items.map((i) => {
        const here = isHere(i, pathname)
        return (
          <Link key={i.to} to={i.to} aria-current={here ? 'page' : undefined} className={style}>
            <span className={`rounded-full px-4 py-0.5 ${here ? 'bg-brand-soft text-brand' : ''}`}>
              <Icon name={i.icon} />
            </span>
            <span className="max-w-full truncate px-1">{i.label}</span>
          </Link>
        )
      })}
      {onMore && (
        <button type="button" className={style} onClick={onMore}>
          <span className="px-4 py-0.5">
            <Icon name="menu" />
          </span>
          More
        </button>
      )}
    </nav>
  )
}

export function Shell() {
  const me = useMe()
  const can = useCan()
  const panel = usePanel()
  const { groups } = panel
  const bottom = useBottom(panel)
  const shortcuts = useShortcuts(panel)
  const top = hasTopMenu(me, panel)
  const small = useStore((s) => s.ui.smallMenu)
  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState<HTMLElement | null>(null)
  const { pathname, search } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  useEffect(() => setOpen(false), [pathname, search])
  useEffect(() => {
    if (!open) return
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [open])

  // Inside one course the page keeps its place; moving elsewhere shows the loading screen at once.
  const section = pathname.split('/').slice(0, 3).join('/')
  const main = useArrival<HTMLElement>(section)
  const portal = panel.id === 'academy' ? portalOf(me) : panel.label
  useEffect(() => {
    document.title = `${me.academy.name} · ${portal}`
  }, [me.academy.name, portal])
  const home = `${me.academy.name}, home`
  const days = me.academy.trial_days_left
  // Nothing to press by accident while taking an exam.
  const exam = pathname.includes('/attempts/') && pathname.startsWith('/learn/')
  // Students learn on a plain white page, and a lesson has the screen to itself.
  const learning = top && pathname.startsWith('/learn/')
  const lesson = learning ? pathname.match(/^(\/learn\/[^/]+)\/topics\//)?.[1] : undefined
  const footer = [...groups.flatMap((g) => g.items).filter((i) => i.to !== '/profile').slice(0, 3), { label: 'Profile', to: '/profile' }]
  return (
    <div className={`flex min-h-screen flex-col transition-[padding] duration-200 ${top ? '' : small ? 'lg:pl-(--side-small)' : 'lg:pl-(--side)'} ${learning ? 'learn' : ''}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">
        Skip to content
      </a>
      <Busy />

      {!top && (
        <aside className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-white transition-[width] duration-200 lg:flex ${small ? 'w-(--side-small)' : 'w-(--side)'}`}>
          <Link to={panel.home} aria-label={home} className={`flex h-16 shrink-0 items-center ${small ? 'justify-center px-3' : 'px-5'}`}>
            {small ? <AcademyMark academy={me.academy} className="max-w-full" /> : <AcademyLockup academy={me.academy} note={portal} />}
          </Link>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
            <SideNav groups={groups} small={small} />
          </div>
          <div className="border-t border-line p-3">
            <button type="button" aria-pressed={small} title={small ? 'Wider menu' : undefined} className={`flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-ink-2 hover:bg-canvas hover:text-ink ${small ? 'justify-center' : ''}`} onClick={() => setSmallMenu(!small)}>
              <Icon name="side" />
              <span className={small ? 'sr-only' : ''}>{small ? 'Wider menu' : 'Smaller menu'}</span>
            </button>
          </div>
        </aside>
      )}

      {lesson ? (
        <header className="border-b border-line">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-5 px-4 text-base sm:px-6 lg:px-8">
            <Link to={lesson} className="inline-flex min-h-11 shrink-0 items-center gap-2 font-medium hover:text-link">
              <Icon name="back" /> Back to course
            </Link>
            <Link to={panel.home} aria-label={home} className="min-w-0">
              <AcademyLockup academy={me.academy} />
            </Link>
          </div>
        </header>
      ) : (
        <div className="sticky top-0 z-30">
          <header className="relative z-20 border-b border-line bg-white/95 backdrop-blur">
            <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
              {/* Beside the full side menu, which already shows it, this is only space. */}
              <div className={`flex min-w-0 items-center gap-3 ${top ? 'max-md:flex-1 lg:max-w-80' : 'flex-1'}`}>
                <Link to={panel.home} aria-label={home} className={`inline-flex min-w-0 ${top || small ? '' : 'lg:hidden'}`}>
                  {top && (
                    <span className="hidden md:max-lg:block">
                      <AcademyMark academy={me.academy} />
                    </span>
                  )}
                  <span className={`min-w-0 ${top ? 'md:max-lg:hidden' : ''}`}>
                    <AcademyLockup academy={me.academy} note={portal} markClass={top ? '' : 'lg:hidden'} />
                  </span>
                </Link>
                <PanelSwitch now={panel} />
              </div>
              {top && (
                <div className="hidden flex-1 justify-center md:flex">
                  <TopNav groups={groups} />
                </div>
              )}
              {shortcuts.length > 0 && (
                <Menu right plain className="btn-main px-3" name="Add new" label={<><Icon name="plus" className="size-5" /><span className="max-sm:sr-only">Add new</span></>}>
                  {shortcuts.map((s) => (
                    <Link key={s.to} to={s.to} className={row}>
                      <Icon name={s.icon} className="size-5 text-link" /> {s.label}
                    </Link>
                  ))}
                </Menu>
              )}
              <NotificationsMenu />
              <Menu right plain name={`Account: ${me.user.full_name}`} className="rounded-full p-0.5 hover:bg-canvas" label={<Avatar name={me.user.full_name} />}>
                <div className="flex items-center gap-3 px-3 py-2">
                  <Avatar name={me.user.full_name} />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{me.user.full_name}</p>
                    <p className="text-xs text-ink-2">{me.role.name}</p>
                  </div>
                </div>
                <hr className="my-2 border-line" />
                <NavLink to="/profile" className={row}>
                  <Icon name="user" className="size-5 text-ink-2" /> Profile
                </NavLink>
                <button type="button" className={row} onClick={signOutNow}>
                  <Icon name="out" className="size-5 text-ink-2" /> Sign out
                </button>
              </Menu>
            </div>
          </header>
          <div ref={setPlace} className="relative z-10" />
        </div>
      )}

      {open && (
        <div ref={leaves} className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" className="veil absolute inset-0 w-full bg-ink/45 backdrop-blur-xs" onClick={() => setOpen(false)} />
          <div role="dialog" aria-modal aria-label="Menu" className="drawer absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-card bg-white p-5 pb-8 shadow-pop">
            <div className="mb-4 flex items-center justify-between">
              <AcademyLockup academy={me.academy} note={portal} />
              <button type="button" autoFocus aria-label="Close menu" className="btn-icon" onClick={() => setOpen(false)}>
                <Icon name="close" />
              </button>
            </div>
            <SideNav groups={groups} />
            <div className="mt-4 border-t border-line pt-4">
              {!groups.some((g) => g.items.some((i) => i.to === '/profile')) && (
                <Link to="/profile" className={row}>
                  <Icon name="user" className="size-5 text-ink-2" /> Profile
                </Link>
              )}
              <button type="button" className={row} onClick={signOutNow}>
                <Icon name="out" className="size-5 text-ink-2" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {me.academy.status === 'suspended' && (
        <p role="alert" className="bg-bad-bg px-4 py-2 text-center text-bad">
          Your academy is suspended. You can look around, but changes are turned off.
          {can('academy.billing_view') && (
            <>
              {' '}
              <Link to="/billing" className="link">
                See your invoices
              </Link>
            </>
          )}
        </p>
      )}
      {days !== null && can('academy.billing_view') && (
        <p className="bg-lilac px-4 py-2 text-center">
          Your free trial ends in {days} {days === 1 ? 'day' : 'days'}.{' '}
          <Link to="/billing" className="link">
            See your plan
          </Link>
        </p>
      )}
      <div className="flex flex-1 flex-col">
        <main ref={main} id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <SubNavPlace value={place}>
            <Suspense key={section} fallback={<Loading />}>
              <Outlet />
            </Suspense>
          </SubNavPlace>
        </main>
        <div className={exam || lesson ? '' : top ? 'max-md:pb-16' : 'max-lg:pb-16'}>
          <Footer links={footer} />
        </div>
      </div>
      {!exam && !lesson && <BottomBar items={bottom} top={top} onMore={top && groups.flatMap((g) => g.items).length <= bottom.length ? undefined : () => setOpen(true)} />}
    </div>
  )
}
