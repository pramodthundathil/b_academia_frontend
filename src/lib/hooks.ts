import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

/** The value, once it has stopped changing for a moment. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

/** A form that opens from a link: `?new` in the address. So shortcuts anywhere can open it. */
export function useNew(): [open: boolean, setOpen: (open: boolean) => void] {
  const [params, setParams] = useSearchParams()
  const setOpen = (open: boolean) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old)
        if (open) next.set('new', '')
        else next.delete('new')
        return next
      },
      { replace: true },
    )
  return [params.has('new'), setOpen]
}
