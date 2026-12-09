import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { MochiBuddy } from '@/components/MochiBuddy'
import { formatVND, sumSpent } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import { TransactionDetailSheet } from '@/features/transactions/TransactionDetailSheet'
import type { CalendarTx } from '@/hooks/useCalendar'
import { CalendarTxRow } from './CalendarTxRow'
import { getDayLabel } from './dayLabel'

/** Days shown before "Xem thêm" — keeps long months scannable */
const INITIAL_DAYS = 5

interface MonthTransactionListProps {
  /** Month transactions, newest first (useCalendar().monthTxsWithCategory) */
  transactions: CalendarTx[]
  today: string
  /** Tap on a day header → select that day on the grid */
  onSelectDay: (date: string) => void
}

/**
 * Month-wide spending list shown under the calendar when no day is selected:
 * grouped by day (newest first), each group with its day total.
 */
export function MonthTransactionList({ transactions, today, onSelectDay }: MonthTransactionListProps) {
  const [expanded, setExpanded] = useState(false)
  const [selectedTx, setSelectedTx] = useState<CalendarTx | null>(null)

  const groups = useMemo(() => {
    const byDate = new Map<string, CalendarTx[]>()
    for (const tx of transactions) {
      const list = byDate.get(tx.date)
      if (list) list.push(tx)
      else byDate.set(tx.date, [tx])
    }
    return [...byDate].map(([date, txs]) => ({ date, txs, total: sumSpent(txs) }))
  }, [transactions])

  const visible = expanded ? groups : groups.slice(0, INITIAL_DAYS)
  const hiddenCount = groups.length - visible.length

  return (
    <div className="px-4">
      <div className="mb-2.5 flex items-baseline justify-between px-1">
        <p className="section-title">Chi tiêu trong tháng</p>
        {transactions.length > 0 && (
          <p className="text-[11px] font-semibold text-text-hint">
            {transactions.length} giao dịch · {groups.length} ngày
          </p>
        )}
      </div>

      {groups.length === 0 ? (
        <div className="glass flex flex-col items-center gap-2 rounded-[24px] px-5 py-8 text-center">
          <MochiBuddy size={76} withCoin={false} />
          <p className="text-[13px] font-medium text-text-muted">Tháng này chưa có chi tiêu nào</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {visible.map(({ date, txs, total }) => {
            const { title, sub } = getDayLabel(date, today)
            return (
              <section key={date} className="glass overflow-hidden rounded-[24px]" aria-label={`${title} ${sub}`}>
                {/* Day header → selects the day on the calendar */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light')
                    onSelectDay(date)
                  }}
                  className="flex w-full items-center justify-between gap-3 border-b border-border px-5 py-3 text-left transition-colors active:bg-fill"
                >
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="text-[14px] font-black text-text">{title}</span>
                    <span className="font-num text-[11px] font-semibold text-text-hint">{sub.slice(0, 5)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {total > 0 && (
                      <span className="font-num text-[13px] font-black text-accent-dark">−{formatVND(total)}đ</span>
                    )}
                    <ChevronRight size={14} className="text-text-hint" aria-hidden />
                  </span>
                </button>

                {txs.map((tx, i) => (
                  <CalendarTxRow key={tx.id} tx={tx} divider={i > 0} onOpen={() => setSelectedTx(tx)} />
                ))}
              </section>
            )
          })}

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light')
                setExpanded(true)
              }}
              className="soft-tile flex h-11 items-center justify-center gap-1.5 rounded-2xl text-[13px] font-bold text-accent-dark active:scale-[0.98] transition-transform"
            >
              Xem thêm {hiddenCount} ngày
              <ChevronDown size={15} strokeWidth={2.5} aria-hidden />
            </button>
          )}
        </div>
      )}

      <TransactionDetailSheet
        open={!!selectedTx}
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onUpdated={() => setSelectedTx(null)}
        onDeleted={() => setSelectedTx(null)}
      />
    </div>
  )
}
