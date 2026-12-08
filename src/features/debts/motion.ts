import type { Transition, Variants } from 'framer-motion'

/* ───────────────────────────────────────────
   Shared motion language for the debt book — one place to tune the feel.
   ─────────────────────────────────────────── */

/** iOS-like ease (same curve vaul uses for its drawers). */
export const EASE_OUT_IOS = [0.32, 0.72, 0, 1] as const

export const SPRING_SOFT: Transition = { type: 'spring', stiffness: 380, damping: 34, mass: 0.9 }
export const SPRING_SNAPPY: Transition = { type: 'spring', stiffness: 520, damping: 38 }

/** Parent of a staggered list. */
export const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.03 } },
}

/** Child of a staggered list: rise + fade in, collapse on exit. */
export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: SPRING_SOFT },
  exit: { opacity: 0, scale: 0.96, transition: { duration: 0.18, ease: EASE_OUT_IOS } },
}

/** Row that collapses its height when removed (settled / deleted). */
export const rowVariants: Variants = {
  hidden: { opacity: 0, height: 0 },
  show: { opacity: 1, height: 'auto', transition: { duration: 0.32, ease: EASE_OUT_IOS } },
  exit: { opacity: 0, height: 0, transition: { duration: 0.26, ease: EASE_OUT_IOS } },
}
