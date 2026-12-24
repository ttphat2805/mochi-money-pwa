import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { triggerHaptic } from '@/lib/haptic'
import { SPRING_SNAPPY } from './motion'

export interface SwipeAction {
  key: string
  label: string
  icon: ReactNode
  /** Button background */
  color: string
  /** Text/icon color on that background */
  fg?: string
  onAction: () => void
}

const ACTION_W = 72

/** The row currently swiped open — only one at a time, like iOS. */
let openRow: (() => void) | null = null

function markOpen(close: () => void) {
  if (openRow !== close) openRow?.()
  openRow = close
}

function markClosed(close: () => void) {
  if (openRow === close) openRow = null
}

/**
 * Row that reveals actions on a left swipe (iOS-mail style).
 * Locks to the horizontal axis so vertical scrolling stays smooth.
 */
export function SwipeRow({
  actions,
  children,
  onTap,
}: {
  actions: SwipeAction[]
  children: ReactNode
  onTap: () => void
}) {
  const width = ACTION_W * actions.length
  const x = useMotionValue(0)
  const draggedRef = useRef(false)
  // Actions fade/scale in as they are uncovered
  const actionsOpacity = useTransform(x, [-width, -24, 0], [1, 0.6, 0])
  const actionsScale = useTransform(x, [-width, 0], [1, 0.85])

  const close = useCallback(() => void animate(x, 0, SPRING_SNAPPY), [x])
  useEffect(() => () => markClosed(close), [close])

  const settle = (open: boolean) => {
    if (open) markOpen(close)
    else markClosed(close)
    animate(x, open ? -width : 0, SPRING_SNAPPY)
  }

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const open = info.offset.x < -width / 2 || info.velocity.x < -400
    if (open && x.get() > -width - 1) triggerHaptic('light')
    settle(open)
    // Swallow the click that follows a drag
    setTimeout(() => (draggedRef.current = false), 60)
  }

  return (
    // isolate: keeps the row's z-10 local, so rows never paint over the
    // sticky search/tabs bar while the list scrolls under it
    <div className="relative isolate overflow-hidden">
      {/* Actions underneath */}
      <motion.div
        className="absolute inset-y-0 right-0 flex"
        style={{ width, opacity: actionsOpacity, scale: actionsScale, originX: 1 }}
      >
        {actions.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={() => {
              triggerHaptic('medium')
              settle(false)
              a.onAction()
            }}
            className="!min-h-0 flex h-full flex-col items-center justify-center gap-1 text-[10px] font-bold"
            style={{ width: ACTION_W, background: a.color, color: a.fg ?? '#fff' }}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
      </motion.div>

      {/* Foreground */}
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -width, right: 0 }}
        dragElastic={{ left: 0.12, right: 0.02 }}
        dragMomentum={false}
        onDragStart={() => (draggedRef.current = true)}
        onDragEnd={handleDragEnd}
        style={{ x, touchAction: 'pan-y' }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onTap()
          }
        }}
        onClick={() => {
          if (draggedRef.current) return
          if (x.get() < -4) {
            settle(false)
            return
          }
          onTap()
        }}
        className="relative z-10 bg-card"
      >
        {children}
      </motion.div>
    </div>
  )
}
