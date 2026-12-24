import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cn, tint } from '@/lib/utils'

export function ActionButton({
  children,
  onClick,
  variant,
  color,
  icon,
}: {
  children: ReactNode
  onClick: () => void
  variant: 'solid' | 'soft' | 'ghost' | 'danger'
  color?: string
  icon?: ReactNode
}) {
  const style =
    variant === 'solid'
      ? { background: color, color: 'var(--color-bg)' }
      : variant === 'soft'
        ? { background: tint(color ?? '#fff', 14), color, boxShadow: `inset 0 0 0 1.5px ${tint(color ?? '#fff', 35)}` }
        : undefined
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      style={style}
      className={cn(
        'flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-bold transition-colors',
        variant === 'solid' && 'font-black',
        variant === 'ghost' && 'border border-border bg-card text-text active:bg-surface2',
        variant === 'danger' && 'border border-danger/25 bg-danger/10 text-danger-text active:bg-danger/20',
      )}
    >
      {icon}
      {children}
    </motion.button>
  )
}
