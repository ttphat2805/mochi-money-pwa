import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { EASE_OUT } from './motion'

export interface DonutSlice {
  key: string | number
  value: number
  color: string
}

const R = 42
const STROKE = 11
const GAP = 1.2 // % of the ring

/** Lightweight SVG donut (no chart library); `children` sit in the hole. */
export function SpendingDonut({ slices, label, children }: { slices: DonutSlice[]; label: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  const total = slices.reduce((s, d) => s + d.value, 0)
  const gap = slices.length > 1 ? GAP : 0
  const arcs = slices.map((d, i) => ({
    ...d,
    size: (d.value / total) * 100,
    start: (slices.slice(0, i).reduce((s, x) => s + x.value, 0) / total) * 100,
  }))

  return (
    <div className="relative mx-auto size-[208px]">
      <motion.svg
        viewBox="0 0 100 100"
        className="size-full"
        role="img"
        aria-label={label}
        initial={reduce ? false : { opacity: 0, rotate: -110, scale: 0.92 }}
        animate={{ opacity: 1, rotate: -90, scale: 1 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
      >
        {arcs.map((a) => (
          <circle
            key={a.key}
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={a.color}
            strokeWidth={STROKE}
            pathLength={100}
            strokeDasharray={`${Math.max(0.4, a.size - gap)} 100`}
            strokeDashoffset={-(a.start + gap / 2)}
          />
        ))}
      </motion.svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}
