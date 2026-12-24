import { CloseButton } from '@/components/CloseButton'
import { NoteBadge } from '@/components/NoteBadge'
import { SleepyMochi } from '@/components/SleepyMochi'
import { TransactionDetailSheet } from '@/features/transactions/TransactionDetailSheet'
import { softDeleteWithUndo } from '@/features/transactions/softDeleteWithUndo'
import { useHistory, type TransactionWithCategory } from '@/hooks/useHistory'
import type { DashboardData } from '@/hooks/useDashboard'
import { triggerHaptic } from '@/lib/haptic'
import { formatVND, getDateLabel, inkColor, sumSpent, tint } from '@/lib/utils'
import type { Transaction } from '@/types'
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion'
import { Trash } from 'lucide-react'
import { CategoryIcon } from '@/components/CategoryIcon'
import * as React from 'react'
import { useCallback, useMemo, useState } from 'react'

const SWIPE_OPEN_X = -64

// ── Transaction row ────────────────────────────────────────────

function TxRow({
  tx,
  onSelect,
  onDelete,
}: {
  tx: TransactionWithCategory
  onSelect: (tx: Transaction) => void
  onDelete: (tx: Transaction) => void
}) {
  const x = useMotionValue(0)
  // Fully hidden while closed: red would bleed through at the card's edges
  const deleteOpacity = useTransform(x, [-8, 0], [1, 0])
  const [hasDragged, setHasDragged] = React.useState(false)
  // The delete button is only interactive while the row is swiped open, so a
  // plain tap on a closed row can never hit it
  const [isOpen, setIsOpen] = React.useState(false)

  const settle = (open: boolean) => {
    setIsOpen(open)
    animate(x, open ? SWIPE_OPEN_X : 0, { type: 'spring', bounce: 0.2, duration: 0.3 })
  }

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 10) {
      setHasDragged(true)
      setTimeout(() => setHasDragged(false), 50)
    }
    const open = info.velocity.x < -300 || (info.velocity.x <= 300 && x.get() < SWIPE_OPEN_X / 2)
    if (open && !isOpen) triggerHaptic('light')
    settle(open)
  }

  return (
    <div className="relative w-full overflow-hidden">
      {/* Delete action behind the row — active only when swiped open */}
      <motion.button
        type="button"
        style={{ opacity: deleteOpacity }}
        onClick={() => {
          if (!isOpen) return
          triggerHaptic('medium')
          onDelete(tx)
        }}
        tabIndex={isOpen ? 0 : -1}
        aria-hidden={!isOpen}
        aria-label={`Xoá giao dịch ${tx.category?.name ?? ''} ${formatVND(tx.amount)}đ`}
        className={`absolute inset-y-0 right-0 w-[64px] flex items-center justify-center bg-danger ${
          isOpen ? '' : 'pointer-events-none'
        }`}
      >
        <Trash className="size-4 text-white" />
      </motion.button>

      <motion.button
        type="button"
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: SWIPE_OPEN_X, right: 0 }}
        dragElastic={0.05}
        style={{ x }}
        onDragEnd={handleDragEnd}
        onClick={(e) => {
          if (hasDragged) return
          if (isOpen || Math.abs(x.get()) > 5) {
            settle(false)
            e.preventDefault()
            return
          }
          onSelect(tx)
        }}
        whileTap={{ backgroundColor: 'var(--color-fill)' }}
        className="flex min-h-[58px] items-center gap-3 px-4 py-2.5 bg-card transition-colors cursor-grab active:cursor-grabbing text-left w-full relative z-10"
      >
        <div
          className="shrink-0 flex items-center justify-center rounded-[12px] border border-border/40"
          style={{
            width: 40,
            height: 40,
            background: tx.category?.color ? tint(tx.category.color, 8) : 'var(--color-surface2)',
          }}
        >
          <CategoryIcon
            icon={tx.category?.icon}
            size={18}
            color={tx.category?.color ?? 'var(--color-text-muted)'}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-0.5">
            <p className="truncate text-[14px] font-bold text-text">
              {tx.category?.name ?? 'Không rõ'}
            </p>
            {tx.isNote && (
              <NoteBadge />
            )}
          </div>
          {/* The day is in the group header */}
          {tx.note && <p className="truncate text-[12px] text-text-hint">{tx.note}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {!tx.isNote && (
            <span className="text-text-muted text-[13px] font-medium opacity-60">−</span>
          )}
          <span
            className={`font-num text-[15px] font-black tracking-tight ${
              tx.isNote ? 'text-text-muted' : 'text-text'
            }`}
          >
            {formatVND(tx.amount)}đ
          </span>
        </div>
      </motion.button>
    </div>
  )
}

// ── Group transactions by date ─────────────────────────────────

function groupByDate(txs: TransactionWithCategory[]): [string, TransactionWithCategory[]][] {
  const map = new Map<string, TransactionWithCategory[]>()
  for (const tx of txs) {
    if (!map.has(tx.date)) map.set(tx.date, [])
    map.get(tx.date)!.push(tx)
  }
  return [...map.entries()]
}

// ── Main HistoryTab ────────────────────────────────────────────

interface HistoryTabProps {
  data: DashboardData
  categoryId: number | null
  onClearCategory: () => void
}

export function HistoryTab({ data, categoryId, onClearCategory }: HistoryTabProps) {
  const transactions = useHistory(data.monthTxs, categoryId)
  const category = data.selected?.category
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null)

  const handleSelect = useCallback((tx: Transaction) => setSelectedTx(tx), [])

  // Shared soft-delete + "Hoàn tác" flow (same as TransactionDetailSheet)
  const handleDelete = useCallback((tx: Transaction) => {
    if (tx.id == null) return
    void softDeleteWithUndo({ id: tx.id, amount: tx.amount })
  }, [])

  const noteCount = transactions.filter((t) => t.isNote).length
  const groups = useMemo(() => groupByDate(transactions), [transactions])

  return (
    <>
      <div className="flex flex-col pb-32 pt-3 animate-in fade-in duration-150">
        {/* What the list adds up to, for the active filter */}
        {(category || transactions.length > 0) && (
          <div className="mx-4 mb-3 flex items-center gap-3 rounded-[20px] border border-border bg-card px-4 py-2.5">
            {category && <CategoryIcon icon={category.icon} size={20} color={inkColor(category.color)} />}
            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-text-muted">
              {transactions.length - noteCount} giao dịch
              {noteCount > 0 && ` · ${noteCount} ghi chú`}
            </p>
            <p className="font-num text-[15px] font-black text-text">{formatVND(sumSpent(transactions))}đ</p>
            {category && <CloseButton label="Bỏ lọc danh mục" onClick={onClearCategory} />}
          </div>
        )}

        {/* Transaction list — reserved height so switching filters can't
            collapse the page and cause a vertical scroll jump */}
        <div className="min-h-[55dvh]">
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center px-8 pt-14 text-center">
            <SleepyMochi size={116} />
            <p className="mt-4 text-[14px] font-semibold text-text-muted">
              {category ? `Không có giao dịch ${category.name} trong tháng này` : 'Chưa có giao dịch trong tháng này'}
            </p>
          </div>
        ) : (
          // No keyed remount here: re-keying on filter change would unmount
          // and remount every swipeable row just to replay a fade
          <div className="mx-4 flex flex-col gap-3">
            {groups.map(([date, txs]) => {
              const dayTotal = sumSpent(txs)
              return (
                <div
                  key={date}
                  // content-visibility: days off screen cost nothing to lay out or paint
                  className="overflow-hidden rounded-[20px] border border-border bg-card [contain-intrinsic-size:auto_160px] [content-visibility:auto]"
                >
                  {/* Date header */}
                  <div className="flex items-center justify-between px-4 pt-3 pb-1">
                    <span className="text-[13px] font-bold text-text">
                      {getDateLabel(date)}
                    </span>
                    <span className="font-num text-[12px] text-text-muted">
                      −{formatVND(dayTotal)}đ
                    </span>
                  </div>

                  {/* Transactions for that day */}
                  <div>
                    {txs.map((tx) => (
                      <TxRow key={tx.id} tx={tx} onSelect={handleSelect} onDelete={handleDelete} />
                    ))}
                  </div>
                </div>
              )
            })}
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
