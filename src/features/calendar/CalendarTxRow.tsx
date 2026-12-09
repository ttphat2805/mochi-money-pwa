import { ChevronRight } from 'lucide-react'
import { motion } from 'framer-motion'
import { formatVND, tint } from '@/lib/utils'
import { NoteBadge } from '@/components/NoteBadge'
import { CategoryIcon } from '@/components/CategoryIcon'
import type { CalendarTx } from '@/hooks/useCalendar'

/** One transaction row — shared by the day panel and the month list. */
export function CalendarTxRow({
  tx,
  divider,
  onOpen,
}: {
  tx: CalendarTx
  /** Draw a top border (every row but the first) */
  divider: boolean
  onOpen: () => void
}) {
  const timeLabel = tx.createdAt
    ? new Date(tx.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })
    : ''
  const catColor = tx.category?.color ?? 'var(--color-text-muted)'

  return (
    <motion.button
      type="button"
      whileTap={{ backgroundColor: 'var(--color-fill)' }}
      onClick={onOpen}
      className="flex w-full items-center gap-3.5 px-5 py-3.5 text-left transition-colors"
      style={{ borderTop: divider ? '1px solid var(--color-border)' : 'none' }}
    >
      {/* Category icon */}
      <div
        className="flex shrink-0 items-center justify-center rounded-[14px] leading-none"
        style={{
          width: 42,
          height: 42,
          background: tint(catColor, 16),
          boxShadow: `inset 0 0 0 1px ${tint(catColor, 22)}`,
        }}
      >
        <CategoryIcon icon={tx.category?.icon} size={20} color={tx.category?.color} className="text-text-muted" />
      </div>

      {/* Name + note/time */}
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex items-center gap-1.5">
          <p className="truncate text-[14px] leading-tight font-bold text-text">{tx.category?.name ?? 'Không rõ'}</p>
          {tx.isNote && <NoteBadge />}
        </div>
        <p className="truncate text-[11px] text-text-hint">{tx.note ? `${tx.note} · ${timeLabel}` : timeLabel}</p>
      </div>

      {/* Amount + chevron */}
      <div className="flex shrink-0 items-center gap-1">
        <p
          className="font-num text-[14px] leading-none font-bold"
          style={{ color: tx.isNote ? 'var(--color-text-muted)' : 'var(--color-text)' }}
        >
          −{formatVND(tx.amount)}đ
        </p>
        <ChevronRight size={13} className="text-text-hint/50" />
      </div>
    </motion.button>
  )
}
