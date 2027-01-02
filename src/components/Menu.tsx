import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { leaves } from '../lib/motion'
import { Icon } from './icons'

type Props = { label: ReactNode; name?: string; className?: string; right?: boolean; plain?: boolean; children: ReactNode }

/** A button that opens a small panel. It closes on Escape, a click elsewhere, or moving to another page. */
export function Menu({ label, name, className = '', right, plain, children }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { key } = useLocation()
  useEffect(() => setOpen(false), [key])
  // Keep the panel on the screen, wherever its button is.
  useLayoutEffect(() => {
    const panel = open && box.current?.lastElementChild
    if (!(panel instanceof HTMLElement)) return
    const button = box.current!.getBoundingClientRect()
    // A search box in the panel takes the keyboard first, which can have moved the page sideways.
    const left = window.scrollX + (right ? button.right - panel.offsetWidth : button.left)
    const most = document.documentElement.clientWidth - panel.offsetWidth - 12
    panel.style.translate = `${Math.max(12, Math.min(left, most)) - left}px`
  }, [open, right])
  useEffect(() => {
    if (!open) return
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false)
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      box.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('focusin', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('focusin', away)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div ref={box} className="relative min-w-0">
      <button type="button" aria-label={name} aria-expanded={open} onClick={() => setOpen(!open)} className={`flex max-w-full items-center gap-1 ${className}`}>
        {label}
        {!plain && <Icon name="down" className={`size-4 transition ${open ? 'rotate-180' : ''}`} />}
      </button>
      {open && <div ref={leaves} className={`pop absolute z-40 mt-2 max-h-[70vh] w-64 overflow-y-auto rounded-card border border-line bg-white p-2 text-ink shadow-pop ${right ? 'pop-right right-0' : 'left-0'}`}>{children}</div>}
    </div>
  )
}
