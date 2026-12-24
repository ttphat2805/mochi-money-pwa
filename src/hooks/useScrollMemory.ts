import { useCallback, useLayoutEffect, type RefObject, type UIEvent } from 'react'

/** Marks a screen's main scroll area: <div data-main-scroll> */
const MAIN_SCROLL = '[data-main-scroll]'
/** Content comes from live queries, so wait a moment for it to be tall enough */
const RESTORE_TIMEOUT_MS = 800

const positions = new Map<string, number>()

/**
 * Remembers how far each screen was scrolled and puts it back when the user
 * returns, like native tabs. Pass `null` for screens that should open at the top.
 */
export function useScrollMemory(wrapRef: RefObject<HTMLElement | null>, key: string | null) {
  useLayoutEffect(() => {
    const target = key ? positions.get(key) : undefined
    if (!target) return
    const deadline = performance.now() + RESTORE_TIMEOUT_MS
    let raf = 0
    const stop = () => cancelAnimationFrame(raf)
    const tryRestore = () => {
      const el = wrapRef.current?.querySelector(MAIN_SCROLL)
      const ready = el && el.scrollHeight - el.clientHeight >= target
      if (el && (ready || performance.now() > deadline)) el.scrollTop = target
      else if (performance.now() <= deadline) raf = requestAnimationFrame(tryRestore)
    }
    tryRestore()
    // The user started scrolling first: don't fight them
    window.addEventListener('touchstart', stop, { once: true, passive: true })
    return () => {
      stop()
      window.removeEventListener('touchstart', stop)
    }
  }, [wrapRef, key])

  /** Put on the wrapper as onScrollCapture (scroll events don't bubble) */
  const onScrollCapture = useCallback(
    (e: UIEvent<HTMLElement>) => {
      const el = e.target as HTMLElement
      if (key && el.matches(MAIN_SCROLL)) positions.set(key, el.scrollTop)
    },
    [key],
  )

  const scrollToTop = useCallback(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    wrapRef.current?.querySelector(MAIN_SCROLL)?.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }, [wrapRef])

  return { onScrollCapture, scrollToTop }
}

export function forgetScroll(key: string) {
  positions.delete(key)
}
