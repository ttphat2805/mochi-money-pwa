import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AlarmClock, ArrowDownLeft, BellRing, ArrowUpRight, ChevronRight, HandCoins } from 'lucide-react'
import { formatShort, tint } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import { DEBT_COLORS } from '@/lib/debt'
import { useDebts } from '@/hooks/useDebts'

/** Compact entry point to the debt book on Home. Reads only debt tables. */
export function DebtHomeCard({ onOpen }: { onOpen: () => void }) {
  const { isLoading, totals } = useDebts()
  if (isLoading) return null

  const isEmpty = totals.openCount === 0
  const lendItems = totals.lendItems
  const borrowItems = totals.borrowItems

  return (
    <div className="px-4">
      <motion.button
        type="button"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
        whileTap={{ scale: 0.98 }}
        onClick={() => {
          triggerHaptic('light')
          onOpen()
        }}
        className="flex w-full items-center gap-3 rounded-[20px] border border-border bg-card px-4 py-3 text-left shadow-sm active:bg-surface2"
      >
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-[12px]"
          style={{ background: `linear-gradient(135deg, ${tint(DEBT_COLORS.lend, 22)}, ${tint(DEBT_COLORS.borrow, 22)})` }}
        >
          <HandCoins size={20} className="text-text" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="text-[14px] font-bold text-text">Sổ nợ</p>
            {totals.overdue > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EF4444]/15 px-1.5 py-px text-[10px] font-bold text-[#F87171]">
                <AlarmClock size={10} /> {totals.overdue} quá hạn
              </span>
            )}
            {totals.dueSoon > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F59E0B]/15 px-1.5 py-px text-[10px] font-bold text-[#FBBF24]">
                <BellRing size={10} /> {totals.dueSoon} sắp hạn
              </span>
            )}
          </div>
          {isEmpty ? (
            <p className="truncate text-[11px] text-text-hint">Cho mượn hay đi mượn, ghi lại để khỏi quên</p>
          ) : (
            <div className="mt-0.5 flex items-center gap-3">
              <Side
                color={DEBT_COLORS.lend}
                icon={<ArrowUpRight size={11} strokeWidth={3} />}
                amount={totals.lend}
                items={lendItems}
              />
              <Side
                color={DEBT_COLORS.borrow}
                icon={<ArrowDownLeft size={11} strokeWidth={3} />}
                amount={totals.borrow}
                items={borrowItems}
              />
            </div>
          )}
        </div>
        <ChevronRight size={18} className="shrink-0 text-text-hint" />
      </motion.button>
    </div>
  )
}

function Side({ color, icon, amount, items }: { color: string; icon: ReactNode; amount: number; items: number }) {
  if (amount === 0 && items === 0) return null
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-bold" style={{ color }}>
      {icon}
      <span className="font-num">{amount > 0 ? formatShort(amount) : ''}</span>
      {items > 0 && (
        <span className="text-[10px] font-semibold opacity-80">
          {amount > 0 ? '+ ' : ''}
          {items} đồ
        </span>
      )}
    </span>
  )
}
