import { useState } from 'react'
import { Plus, CalendarPlus } from 'lucide-react'
import { MochiBuddy } from '@/components/MochiBuddy'
import { formatVND, sumSpent, tint } from '@/lib/utils'
import { TransactionDetailSheet } from '@/features/transactions/TransactionDetailSheet'
import type { CalendarTx } from '@/hooks/useCalendar'
import { motion } from 'framer-motion'
import { usePersonalization } from '@/hooks/usePersonalization'
import { CalendarTxRow } from './CalendarTxRow'
import { getDayLabel } from './dayLabel'

type TxWithCategory = CalendarTx

interface DayDetailPanelProps {
  selectedDay: string
  transactions: TxWithCategory[]
  today: string
  onAddTransaction: () => void
}

export function DayDetailPanel({
  selectedDay,
  transactions,
  today,
  onAddTransaction,
}: DayDetailPanelProps) {
  const { settings } = usePersonalization()
  const accent = settings.accentColor
  const total = sumSpent(transactions)
  const isFuture = selectedDay > today
  const [selectedTx, setSelectedTx] = useState<TxWithCategory | null>(null)
  const { title, sub } = getDayLabel(selectedDay, today)

  return (
    <>
      <div className="glass rounded-[24px] overflow-hidden">
        {/* ── Header ── */}
        <div
          className="px-5 py-4 flex items-center justify-between"
          style={{
            background: `linear-gradient(135deg, ${tint(accent, 16)} 0%, ${tint(accent, 3)} 100%)`,
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          <div>
            <p className="font-num text-[11px] font-semibold text-text-muted mb-0.5">{sub}</p>
            <h3 className="text-[19px] font-black text-text leading-tight tracking-tight">{title}</h3>
          </div>

          <div className="flex items-center gap-2">
            {total > 0 && (
              <div className="text-right">
                <p className="text-[10px] font-bold text-text-muted mb-0.5">Tổng</p>
                <p
                  className="font-num text-[17px] font-black leading-tight"
                  style={{ color: 'var(--color-accent-dark)' }}
                >
                  −{formatVND(total)}đ
                </p>
              </div>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={onAddTransaction}
              aria-label="Thêm chi tiêu"
              className="relative !min-h-10 size-10 rounded-[14px] flex items-center justify-center text-white border border-white/20 after:absolute after:-inset-0.5 after:content-['']"
              style={{
                background: accent,
                boxShadow: '0 8px 18px -6px rgba(var(--color-accent-rgb), 0.6)',
              }}
            >
              <Plus size={18} strokeWidth={2.5} />
            </motion.button>
          </div>
        </div>

        {/* ── Body ── */}
        <div>
          {transactions.length === 0 ? (
            /* Empty state */
            <div className="flex flex-col items-center justify-center py-9 px-5 text-center gap-3">
              {isFuture ? (
                <div
                  className="size-14 rounded-2xl flex items-center justify-center mb-1"
                  style={{ background: tint(accent, 8) }}
                >
                  <CalendarPlus size={26} style={{ color: accent }} strokeWidth={1.5} />
                </div>
              ) : (
                <MochiBuddy size={76} withCoin={false} className="mb-1" />
              )}
              <p className="text-text-muted text-[13px] font-medium leading-snug">
                {isFuture
                  ? 'Chưa có giao dịch — lên kế hoạch trước nhé!'
                  : 'Không có chi tiêu ngày này'}
              </p>
            </div>
          ) : (
            /* Transaction list */
            <div>
              {transactions.map((tx, idx) => (
                <CalendarTxRow key={tx.id} tx={tx} divider={idx > 0} onOpen={() => setSelectedTx(tx)} />
              ))}
            </div>
          )}
        </div>
      </div>

      <TransactionDetailSheet
        open={!!selectedTx}
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onUpdated={() => setSelectedTx(null)}
        onDeleted={() => setSelectedTx(null)}
      />
    </>
  )
}
