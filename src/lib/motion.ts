import { useLayoutEffect, useRef } from 'react'

/** As long as the closing animations in styles/index.css. */
const LEAVE = 140
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)'

const isStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const rise = (node: Element) =>
  node.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE })

/**
 * Give this as the `ref` of anything that opens and closes. React takes it off the page at once, so nothing waits
 * for the animation; what was there is then shown, out of reach, until its `data-leaving` animation is over.
 */
export function leaves(node: HTMLElement | null) {
  if (!node) return
  const parent = node.parentElement
  return () => {
    const next = node.nextSibling
    const scrolled = node.scrollTop
    queueMicrotask(() => {
      // Still there: React only ran this again, as it does while developing.
      if (node.isConnected || !parent?.isConnected || isStill()) return
      node.inert = true
      node.ariaHidden = 'true'
      node.dataset.leaving = ''
      // A window was above everything, and has to stay there.
      const isWindow = node instanceof HTMLDialogElement
      if (isWindow) {
        if (!('showPopover' in node)) return
        node.removeAttribute('open')
        node.popover = 'manual'
      }
      parent.insertBefore(node, next?.parentNode === parent ? next : null)
      if (isWindow) node.showPopover()
      node.scrollTop = scrolled
      setTimeout(() => node.remove(), LEAVE)
    })
  }
}

/** Give this as the `ref` of a loading screen: what takes its place fades in. */
export function arrives(node: HTMLElement | null) {
  if (!node) return
  return () => {
    const { parentElement: parent, previousSibling: before, nextSibling: after } = node
    queueMicrotask(() => {
      if (node.isConnected || !parent?.isConnected || isStill()) return
      if ((before && before.parentNode !== parent) || (after && after.parentNode !== parent)) return
      for (let n = before ? before.nextSibling : parent.firstChild; n && n !== after; n = n.nextSibling)
        if (n instanceof HTMLElement && n.ariaLabel !== 'Loading') rise(n)
    })
  }
}

/** Fades a page in each time `page` changes, without building it again. */
export function useArrival<T extends HTMLElement>(page: string) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    if (ref.current && !isStill()) rise(ref.current)
  }, [page])
  return ref
}
