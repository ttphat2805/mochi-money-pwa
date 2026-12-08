import { useEffect, type CSSProperties } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { formatVND } from '@/lib/utils'
import { EASE_OUT_IOS } from './motion'

/** Number that counts smoothly to its new value, formatted as VND. */
export function AnimatedVND({ value, className, style }: { value: number; className?: string; style?: CSSProperties }) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(value)
  const text = useTransform(mv, (v) => formatVND(Math.round(v)))

  useEffect(() => {
    if (reduce) {
      mv.set(value)
      return
    }
    const controls = animate(mv, value, { duration: 0.7, ease: EASE_OUT_IOS })
    return () => controls.stop()
  }, [value, reduce, mv])

  return (
    <motion.span className={className} style={style}>
      {text}
    </motion.span>
  )
}
