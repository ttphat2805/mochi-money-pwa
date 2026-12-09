import { useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

interface CountUpProps {
  value: number
  /** Formats the in-between numbers too (e.g. formatVND, formatShort) */
  format?: (n: number) => string
  duration?: number
  /** 'tspan' for use inside an SVG <text> */
  as?: 'span' | 'tspan'
  className?: string
}

const plain = (n: number) => String(n)

/**
 * Animated number that counts from its previous value to `value`
 * (ease-out cubic). It writes the text straight to the DOM node every
 * frame — no React state — so a counter never re-renders its parent.
 * The element has no React children; only this effect sets its text.
 */
export function CountUp({ value, format = plain, duration = 900, as = 'span', className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement & SVGTSpanElement>(null)
  const fromRef = useRef(0)
  const formatRef = useRef(format)
  const reduce = useReducedMotion()

  useLayoutEffect(() => {
    formatRef.current = format
  })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fmt = formatRef.current
    if (reduce) {
      fromRef.current = value
      el.textContent = fmt(value)
      return
    }
    const from = fromRef.current
    el.textContent = fmt(from)
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const n = Math.round(from + (value - from) * (1 - (1 - t) ** 3))
      fromRef.current = n
      el.textContent = formatRef.current(n)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration, reduce])

  const Tag = as
  return <Tag ref={ref} className={className} />
}
