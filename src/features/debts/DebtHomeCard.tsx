import { motion, useReducedMotion } from 'framer-motion'
import { AlarmClock, BellRing, ChevronRight, HandCoins, Plus } from 'lucide-react'
import { triggerHaptic } from '@/lib/haptic'
import { useDebts } from '@/hooks/useDebts'

/**
 * Compact liquid-glass entry point to the debt book on Home: open count and
 * due alerts only (amounts live in the debt book itself). Reads only debt tables.

 */
export function DebtHomeCard({ onOpen }: { onOpen: () => void }) {
  const { isLoading, totals } = useDebts()
  const reduce = useReducedMotion()
  if (isLoading) return null

  const isEmpty = totals.openCount === 0
  const hasAlerts = totals.overdue > 0 || totals.dueSoon > 0
  const dotColor = totals.overdue > 0 ? 'var(--color-danger)' : 'var(--color-warning)'

  return (
    <div className="px-4">
      {/* One target: the whole card opens the debt book (the pill is a cue,
          not a separate button) */}
      <motion.button
        type="button"
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
        whileTap={{ scale: 0.98, transition: { type: 'spring', stiffness: 600, damping: 30 } }}
        onClick={() => {
          triggerHaptic('light')
          onOpen()
        }}
        aria-label={isEmpty ? 'Mở sổ nợ để ghi khoản đầu tiên' : `Sổ nợ, ${totals.openCount} khoản đang mở`}
        className="group liquid-glass w-full rounded-[26px] p-4 text-left"
      >
        {/* ── Header ── */}
        <div className="flex items-center gap-3">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-[14px] text-white shadow-accent"
            // Band top color: accent darkened until white reads on it
            style={{ background: 'linear-gradient(135deg, var(--color-accent), var(--frame-from))' }}
          >
            <HandCoins size={21} strokeWidth={2.2} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] leading-tight font-black text-text">Sổ nợ</p>
            <p className="truncate text-[12px] font-medium text-text-muted">
              {isEmpty ? 'Cho mượn hay đi mượn, ghi lại để khỏi quên' : `${totals.openCount} khoản đang mở`}
            </p>
          </div>
          {isEmpty ? (
            <span className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-accent pr-3.5 pl-2.5 text-[13px] font-bold text-on-accent shadow-accent transition-transform duration-150 group-active:scale-95">
              <Plus size={15} strokeWidth={2.8} aria-hidden /> Ghi
            </span>
          ) : (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-fill-strong text-text-muted transition-transform duration-150 group-active:translate-x-0.5">
              <ChevronRight size={18} strokeWidth={2.4} aria-hidden />
            </span>
          )}
        </div>

        {/* ── Due alerts ── */}
        {hasAlerts && (
          <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
            <span className="relative flex size-2.5 shrink-0" aria-hidden>
              <span className="absolute inline-flex size-full rounded-full opacity-60 motion-safe:animate-ping" style={{ background: dotColor }} />
              <span className="relative inline-flex size-2.5 rounded-full" style={{ background: dotColor }} />
            </span>
            <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] font-bold">
              {totals.overdue > 0 && (
                <span className="inline-flex items-center gap-1 text-danger-text">
                  <AlarmClock size={12} strokeWidth={2.6} aria-hidden /> {totals.overdue} khoản quá hạn
                </span>
              )}
              {totals.dueSoon > 0 && (
                <span className="inline-flex items-center gap-1 text-warning-text">
                  <BellRing size={12} strokeWidth={2.6} aria-hidden /> {totals.dueSoon} sắp đến hạn
                </span>
              )}
            </span>
          </div>
        )}
      </motion.button>
    </div>
  )
}
