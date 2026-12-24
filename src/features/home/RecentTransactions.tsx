import * as React from 'react'
import { useState, useCallback, useMemo, useRef } from 'react'
import { cn, formatVND, getTodayString, getVietnameseDateLabel, inkColor, sumSpent, tint } from '@/lib/utils'
import { CategoryFilterChips } from '@/components/CategoryFilterChips'
import { CloseButton } from '@/components/CloseButton'
import { NoteBadge } from '@/components/NoteBadge'
import { TransactionDetailSheet } from '@/features/transactions/TransactionDetailSheet'
import { TransactionSearchSheet } from '@/features/transactions/TransactionSearchSheet'
import { softDeleteWithUndo } from '@/features/transactions/softDeleteWithUndo'
import type { HomeData } from '@/hooks/useHomeData'
import type { BudgetCategory, Transaction } from '@/types'
import { motion, useMotionValue, useTransform, animate, type PanInfo } from 'framer-motion'
import { Trash, ChevronRight, ReceiptText, Search } from 'lucide-react'
import { CategoryIcon } from '@/components/CategoryIcon'
import { triggerHaptic } from '@/lib/haptic'

const SWIPE_HINT_KEY = 'mochi_swipe_hint_seen'
const SWIPE_OPEN_X = -70

// Small header buttons keep their 36px look; an invisible ::after grows the
// hit area to ≥44px (same pattern as closeButtonClass)
const hitAreaY = 'relative !min-h-0 after:absolute after:-inset-y-1 after:inset-x-0 after:content-[""]'
const hitAreaXY = 'relative !min-h-0 after:absolute after:-inset-1 after:content-[""]'

interface RecentTransactionsProps {
  transactions: HomeData['recentTransactions']
  onViewAll: () => void
}

type GroupedDay = {
  label: string
  date: string
  total: number
  showTotal: boolean
  items: HomeData['recentTransactions']
}

/**
 * Group the visible rows by day. Day totals come from `allForTotals` (every
 * loaded transaction matching the active filter), not just the visible
 * slice, so a partially shown day still shows its full total.
 */
function groupByDate(
  visible: HomeData['recentTransactions'],
  allForTotals: HomeData['recentTransactions'],
): GroupedDay[] {
  const map = new Map<string, HomeData['recentTransactions']>()
  for (const tx of visible) {
    const arr = map.get(tx.date) ?? []
    arr.push(tx)
    map.set(tx.date, arr)
  }
  const totals = new Map<string, HomeData['recentTransactions']>()
  for (const tx of allForTotals) {
    if (!map.has(tx.date)) continue
    const arr = totals.get(tx.date) ?? []
    arr.push(tx)
    totals.set(tx.date, arr)
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, items]) => ({
      date,
      // The year only matters when it isn't this one
      label: getVietnameseDateLabel(date).replace(`/${getTodayString().slice(0, 4)}`, ''),
      // sumSpent excludes isNote; deleted rows are already filtered upstream
      total: sumSpent(totals.get(date) ?? items),
      showTotal: (totals.get(date) ?? items).length > 1,
      items,
    }))
}

// Rows shown without a filter. A filtered list shows every match in the loaded
// window, so the count and total above it always match the rows below.
const DEFAULT_VISIBLE = 8

export const RecentTransactions = React.memo(({ transactions, onViewAll }: RecentTransactionsProps) => {
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null)
  const handleSelect = useCallback((tx: Transaction) => setSelectedTx(tx), [])
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [showSwipeHint, setShowSwipeHint] = useState(() =>
    !localStorage.getItem(SWIPE_HINT_KEY) && transactions.length > 0
  )

  // Categories present in the recent window, ordered by most recent use
  const activeCategories = useMemo(() => {
    const seen = new Map<number, BudgetCategory>()
    for (const tx of transactions) {
      if (tx.category?.id != null && !seen.has(tx.category.id)) seen.set(tx.category.id, tx.category)
    }
    return [...seen.values()]
  }, [transactions])

  // Reset the filter if its category left the recent window (e.g. last
  // transaction was deleted) — adjust state during render, not in an effect
  if (selectedCategoryId != null && !activeCategories.some((c) => c.id === selectedCategoryId)) {
    setSelectedCategoryId(null)
  }

  const activeCategory = activeCategories.find((c) => c.id === selectedCategoryId)

  const filtered = useMemo(
    () =>
      selectedCategoryId != null
        ? transactions.filter((tx) => tx.categoryId === selectedCategoryId)
        : transactions,
    [transactions, selectedCategoryId],
  )

  const groups = useMemo(() => {
    const visible = selectedCategoryId != null ? filtered : filtered.slice(0, DEFAULT_VISIBLE)
    return groupByDate(visible, filtered)
  }, [filtered, selectedCategoryId])

  // Auto-dismiss swipe hint after 2.5s
  React.useEffect(() => {
    if (!showSwipeHint) return
    const t = setTimeout(() => {
      setShowSwipeHint(false)
      localStorage.setItem(SWIPE_HINT_KEY, '1')
    }, 2500)
    return () => clearTimeout(t)
  }, [showSwipeHint])

  return (
    <>
      <div className="px-4">
        {/* Section header */}
        <div className="flex items-center justify-between mb-3">
          <p className="section-title">Gần đây</p>
          {transactions.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className={cn(hitAreaXY, 'size-9 rounded-full border border-border bg-card flex items-center justify-center text-text-muted active:scale-90 transition-transform')}
                aria-label="Tìm giao dịch"
              >
                <Search size={16} strokeWidth={2.25} aria-hidden />
              </button>
              <button
                type="button"
                onClick={onViewAll}
                className={cn(hitAreaY, 'flex items-center gap-0.5 h-9 pl-3.5 pr-2.5 rounded-full border border-border bg-card text-[12px] text-accent-dark font-semibold active:opacity-60 transition-opacity')}
              >
                Xem tất cả
                <ChevronRight size={13} className="mt-px" aria-hidden />
              </button>
            </div>
          )}
        </div>

        {/* Edge-to-edge row, only useful with 2+ categories */}
        {activeCategories.length >= 2 && (
          <CategoryFilterChips
            className="-mx-4 mb-3"
            categories={activeCategories}
            selectedId={selectedCategoryId}
            onSelect={setSelectedCategoryId}
          />
        )}

        {/* What the filter shows, and the way out of it */}
        {activeCategory && (
          <div className="mb-3 flex items-center gap-3 rounded-[20px] border border-border bg-card px-4 py-2.5">
            <CategoryIcon icon={activeCategory.icon} size={20} color={inkColor(activeCategory.color)} />
            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-text-muted">
              {activeCategory.name} · {filtered.length} khoản
            </p>
            <p className="font-num text-[15px] font-black text-text">{formatVND(sumSpent(filtered))}đ</p>
            <CloseButton label="Bỏ lọc danh mục" onClick={() => setSelectedCategoryId(null)} />
          </div>
        )}

        {transactions.length === 0 ? (
          <div className="glass rounded-[24px] py-10 flex flex-col items-center gap-2">
            <ReceiptText size={32} className="text-text-hint" strokeWidth={1.5} />
            <p className="text-[13px] text-text-muted font-medium">Chưa có giao dịch nào</p>
            <p className="text-[11px] text-text-hint">Nhấn + để ghi chi tiêu đầu tiên</p>
          </div>
        ) : (
          // No keyed remount here: re-keying on filter change would unmount
          // and remount every swipeable row just to replay a fade.
          // min-height keeps the section from collapsing when a filter
          // shortens the list (prevents vertical scroll jumps).
          <div className={selectedCategoryId != null ? 'flex flex-col gap-3 min-h-[280px]' : 'flex flex-col gap-3'}>
            {groups.map((group, gi) => (
              // Rows stay opaque (bg-card) so the swipe-delete layer is hidden
              <div key={group.date} className="overflow-hidden rounded-[24px] border border-border bg-card shadow-card">
                <div className="flex items-center justify-between px-4 pt-3 pb-1">
                  <span className="text-[13px] font-bold text-text">{group.label}</span>
                  {/* A single row already shows the same amount */}
                  {group.showTotal && (
                    <span className="font-num text-[12px] text-text-muted">−{formatVND(group.total)}đ</span>
                  )}
                </div>
                {group.items.map((tx, i) => (
                  <TransactionRow
                    key={tx.id}
                    tx={tx}
                    isLast={i === group.items.length - 1}
                    onSelect={handleSelect}
                    showSwipeHint={showSwipeHint && gi === 0 && i === 0}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <TransactionSearchSheet open={searchOpen} onClose={() => setSearchOpen(false)} />

      <TransactionDetailSheet
        open={!!selectedTx}
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onUpdated={() => setSelectedTx(null)}
        onDeleted={() => setSelectedTx(null)}
      />
    </>
  )
})

// Optimized TransactionRow with memo and high-performance drag logic
const TransactionRow = React.memo(({
  tx,
  isLast,
  onSelect,
  showSwipeHint = false,
}: {
  tx: HomeData['recentTransactions'][0]
  isLast: boolean
  onSelect: (tx: Transaction) => void
  showSwipeHint?: boolean
}) => {
  const catColor = tx.category?.color ?? 'var(--color-accent)'

  // Format createdAt as HH:mm
  const timeLabel = React.useMemo(() => {
    if (!tx.createdAt) return ''
    const d = new Date(tx.createdAt)
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })
  }, [tx.createdAt])

  const x = useMotionValue(0)
  // Ref, not state: the click fires right after dragEnd, before a re-render
  const draggedRef = useRef(false)
  const [isDeleting, setIsDeleting] = useState(false)
  // Swiped open → delete button exposed and tappable
  const [isOpen, setIsOpen] = useState(false)

  const bgOpacity = useTransform(x, [-60, 0], [1, 0])
  const iconScale = useTransform(x, [-60, -30], [1, 0.7])

  const close = useCallback(() => {
    setIsOpen(false)
    animate(x, 0, { type: 'spring', bounce: 0, duration: 0.3 })
  }, [x])

  const handleDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    if (!isOpen || tx.id == null) return
    triggerHaptic('heavy')
    setIsDeleting(true)
    const target = { id: tx.id, amount: tx.amount }
    setTimeout(async () => {
      const ok = await softDeleteWithUndo(target)
      if (!ok) {
        // Delete failed — bring the row back closed
        setIsDeleting(false)
        setIsOpen(false)
        x.set(0)
      }
    }, 150)
  }, [isOpen, tx.id, tx.amount, x])

  const handleDragEnd = useCallback((_: unknown, info: PanInfo) => {
    // Let the click that follows this drag be ignored, then re-arm
    if (draggedRef.current) setTimeout(() => { draggedRef.current = false }, 50)
    if (info.offset.x < -60 || info.velocity.x < -400) {
      setIsOpen(true)
      animate(x, SWIPE_OPEN_X, { type: 'spring', bounce: 0, duration: 0.3 })
      triggerHaptic('medium')
    } else {
      close()
    }
  }, [x, close])

  const handleDragStart = useCallback(() => {
    draggedRef.current = true
  }, [])

  // One-time discovery hint: nudge the row to peek at the delete action
  // (no text overlay — it used to cover the amount)
  React.useEffect(() => {
    if (!showSwipeHint) return
    const controls = animate(x, [0, -48, -48, 0], { duration: 1.3, delay: 0.6, times: [0, 0.3, 0.6, 1] })
    return () => controls.stop()
  }, [showSwipeHint, x])

  const handleRowClick = useCallback(() => {
    if (draggedRef.current) return
    // Tapping an open row closes it instead of opening the detail sheet
    if (isOpen) {
      close()
      return
    }
    onSelect(tx)
  }, [isOpen, close, onSelect, tx])

  if (isDeleting) return null

  return (
    <div className="relative overflow-hidden w-full bg-card" style={{
      borderBottom: isLast ? 'none' : '0.5px solid var(--color-border)',
    }}>
      {/* Delete background */}
      <motion.div
        style={{ opacity: bgOpacity }}
        className="absolute inset-y-0 right-0 w-[70px] bg-danger flex items-center justify-center pointer-events-none"
      >
        <motion.div style={{ scale: iconScale }}>
          <Trash className="size-[20px] text-white" strokeWidth={2.5} />
        </motion.div>
      </motion.div>

      {/* Delete trigger — only interactive while the row is swiped open,
          otherwise taps on the amount area would delete */}
      <button
        type="button"
        onClick={handleDelete}
        tabIndex={isOpen ? 0 : -1}
        aria-hidden={!isOpen}
        aria-label="Xóa giao dịch"
        className={cn(
          'absolute inset-y-0 right-0 w-[70px] z-20 !min-h-0',
          isOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
      />

      {/* Swipeable row */}
      <motion.button
        type="button"
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: SWIPE_OPEN_X, right: 0 }}
        dragElastic={0.05}
        style={{ x }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onClick={handleRowClick}
        whileTap={{ backgroundColor: 'var(--color-fill)' }}
        className="relative z-10 w-full flex items-center gap-3.5 px-4 py-3.5 text-left bg-card cursor-grab active:cursor-grabbing"
      >
        {/* Category icon */}
        <div
          className="shrink-0 flex items-center justify-center rounded-[14px] leading-none"
          style={{
            width: 42,
            height: 42,
            background: tint(catColor, 16),
            boxShadow: `inset 0 0 0 1px ${tint(catColor, 22)}`,
          }}
        >
          <CategoryIcon icon={tx.category?.icon} size={19} color={tx.category?.color} className="text-text-muted" />
        </div>

        {/* Name + note/time */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            <p className="truncate text-[14px] font-semibold text-text leading-snug">
              {tx.category?.name ?? 'Không rõ'}
            </p>
            {tx.isNote && (
              <NoteBadge />
            )}
          </div>
          <p className="text-text-hint text-[11px] truncate">
            {tx.note ? `${tx.note} · ${timeLabel}` : timeLabel}
          </p>
        </div>

        {/* Amount */}
        <div className="shrink-0 flex items-baseline gap-0.5">
          {!tx.isNote && <span className="text-text-hint text-[12px] font-medium">−</span>}
          <span className={`font-num text-[15px] font-bold tracking-tight ${
            tx.isNote ? 'text-text-muted' : 'text-text'
          }`}>
            {formatVND(tx.amount)}đ
          </span>
        </div>
      </motion.button>

    </div>
  )
})
