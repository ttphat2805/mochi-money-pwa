import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { triggerHaptic } from '@/lib/haptic'
import { cn } from '@/lib/utils'
import type { MochiMood } from '@/lib/mochiMood'
import { MochiMascot } from './MochiMascot'

const GREETINGS = [
  'Xin chào! 👋',
  'Mochi đây nè!',
  'Hôm nay tiêu ít thôi nha 🤏',
  'Nhớ ghi chi tiêu nha ✍️',
  'Tiết kiệm giỏi lắm! ✨',
  'Hihi, nhột quá!',
]

const BUBBLE_MS = 1800

interface MochiBuddyProps {
  size?: number
  withCoin?: boolean
  mood?: MochiMood
  /** Where the speech bubble pops up */
  bubble?: 'top' | 'bottom'
  /** Bubble alignment — 'start' for mascots near the screen's left edge */
  align?: 'center' | 'start'
  className?: string
}

/**
 * Tappable mascot: jumps, blinks and says a short random greeting.
 * The bubble is announced to screen readers (role="status").
 */
export function MochiBuddy({ size = 96, withCoin = true, mood, bubble = 'top', align = 'center', className }: MochiBuddyProps) {
  const [tapCount, setTapCount] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const lastIndex = useRef(-1)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const onTap = () => {
    triggerHaptic('light')
    // Never repeat the same line twice in a row
    let i = Math.floor(Math.random() * GREETINGS.length)
    if (i === lastIndex.current) i = (i + 1) % GREETINGS.length
    lastIndex.current = i
    setMessage(GREETINGS[i])
    setTapCount((n) => n + 1)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(null), BUBBLE_MS)
  }

  return (
    <span className={cn('relative inline-flex', className)}>
      <button
        type="button"
        onClick={onTap}
        aria-label="Mochi — chạm để chào"
        className="!min-h-0 inline-flex items-center justify-center rounded-full outline-offset-4 [-webkit-tap-highlight-color:transparent]"
      >
        {/* New key per tap restarts the reaction animation */}
        <MochiMascot key={tapCount} size={size} withCoin={withCoin} mood={mood} reacting={tapCount > 0} />
      </button>

      <AnimatePresence>
        {message && (
          <motion.span
            key={message + tapCount}
            role="status"
            initial={{ opacity: 0, scale: 0.6, y: bubble === 'top' ? 8 : -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ type: 'spring', bounce: 0.45, duration: 0.45 }}
            className={cn(
              'mochi-bubble pointer-events-none absolute z-40 whitespace-nowrap',
              align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0',
              bubble === 'top' ? 'bottom-full mb-2 origin-bottom' : 'top-full mt-2 origin-top',
            )}
            data-placement={bubble}
            data-align={align}
          >
            {message}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
