import { useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'framer-motion'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { CategoryIcon } from '@/components/CategoryIcon'
import { db } from '@/lib/db'
import { lastNMonthKeys, samePeriodLastMonth, sumByMonth, trendStats, type MonthTotal } from '@/lib/compare'
import { triggerHaptic } from '@/lib/haptic'
import { cn, formatShort, formatVND, getTodayString, inkColor, tint } from '@/lib/utils'
import type { BudgetCategory } from '@/types'
import { ChangeLabel } from './ChangeLabel'

// ── Range filter ──────────────────────────────────────────────

const RANGES = [3, 6, 12] as const
type Range = (typeof RANGES)[number]
const MAX_RANGE = 12

const monthShort = (k: string) => `T${Number(k.slice(5, 7))}`
const monthLong = (k: string) => `Tháng ${Number(k.slice(5, 7))}/${k.slice(0, 4)}`

interface CategoryTrendSheetProps {
  category: BudgetCategory | null
  onClose: () => void
}

/** Bottom sheet: one category's spending over the last 3/6/12 months. */
export function CategoryTrendSheet({ category, onClose }: CategoryTrendSheetProps) {
  // Keep the last category while the close animation runs
  const [shown, setShown] = useState<BudgetCategory | null>(category)
  if (category && category !== shown) setShown(category)

  return (
    <Sheet open={!!category} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="bottom"
        showCloseButton
        className="flex flex-col overflow-hidden rounded-t-2xl bg-bg p-0"
        style={{ maxHeight: '92dvh' }}
      >
        {shown?.id != null && <TrendBody key={shown.id} category={shown} />}
      </SheetContent>
    </Sheet>
  )
}

function TrendBody({ category }: { category: BudgetCategory }) {
  const today = getTodayString()
  const currentKey = today.slice(0, 7)
  const [range, setRange] = useState<Range>(6)
  const [selected, setSelected] = useState(currentKey)

  // One query for the widest range; the filter only slices it
  const allKeys = useMemo(() => lastNMonthKeys(today, MAX_RANGE), [today])
  const txs = useLiveQuery(
    () =>
      db.transactions
        .where('date').between(`${allKeys[0]}-01`, `${currentKey}-32`, true, false)
        .filter((tx) => tx.categoryId === category.id)
        .toArray(),
    [allKeys, currentKey, category.id],
  )

  const months = useMemo(() => sumByMonth(txs ?? [], allKeys).slice(-range), [txs, allKeys, range])
  const stats = useMemo(() => trendStats(months, currentKey), [months, currentKey])
  const peak = Math.max(1, ...months.map((m) => m.total))

  // Month-to-date vs the same days last month
  const lastPeriod = samePeriodLastMonth(today)
  const samePeriodPrev = useMemo(
    () =>
      (txs ?? [])
        .filter((t) => !t.isNote && !t.deletedAt && t.date >= lastPeriod.from && t.date <= lastPeriod.to)
        .reduce((s, t) => s + t.amount, 0),
    [txs, lastPeriod.from, lastPeriod.to],
  )
  const current = months.at(-1)?.total ?? 0
  const selectedMonth = months.find((m) => m.monthKey === selected) ?? months.at(-1)
  const color = category.color
  const ink = inkColor(color)

  return (
    <>
      <SheetTitle className="sr-only">Chi tiêu {category.name} theo tháng</SheetTitle>
      <SheetDescription className="sr-only">
        Biểu đồ chi tiêu của danh mục {category.name} trong {range} tháng gần nhất
      </SheetDescription>

      <div className="overflow-y-auto px-5 pt-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {/* Header */}
        <div className="flex items-center gap-3 pr-10">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-[16px]" style={{ background: tint(color, 16) }}>
            <CategoryIcon icon={category.icon} size={22} color={ink} />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-[18px] font-black text-text">{category.name}</h2>
            <p className="text-[12px] font-medium text-text-muted">Chi tiêu theo tháng</p>
          </div>
        </div>

        {/* This month so far vs the same days last month */}
        <div className="mt-4 rounded-[18px] bg-fill p-3.5">
          <p className="text-[12px] font-semibold text-text-muted">Tháng này (đến ngày {Number(today.slice(8, 10))})</p>
          <div className="mt-0.5 flex items-baseline justify-between gap-2">
            <span className="font-num text-[24px] font-black tracking-tight text-text">
              {formatVND(current)}<span className="ml-0.5 text-[14px] text-text-muted">đ</span>
            </span>
            <ChangeLabel current={current} previous={samePeriodPrev} className="text-[12px]" />
          </div>
          <p className="mt-0.5 text-[11px] text-text-hint">
            Cùng kỳ tháng trước (1–{lastPeriod.endDay}):{' '}
            <span className="font-num font-semibold text-text-muted">{formatShort(samePeriodPrev)}</span>
          </p>
        </div>

        {/* Range filter */}
        <div className="mt-4 flex rounded-full bg-fill p-1" role="radiogroup" aria-label="Khoảng thời gian">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={range === r}
              onClick={() => {
                triggerHaptic('light')
                setRange(r)
              }}
              className={cn(
                'relative !min-h-0 h-9 flex-1 rounded-full text-[13px] font-bold transition-colors',
                range === r ? 'text-on-accent' : 'text-text-muted',
                'after:absolute after:-inset-y-1 after:inset-x-0 after:content-[""]',
              )}
            >
              {range === r && (
                <motion.span
                  layoutId="trend-range"
                  className="absolute inset-0 -z-0 rounded-full bg-accent"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative">{r} tháng</span>
            </button>
          ))}
        </div>

        {/* Bars */}
        <div className="mt-4 rounded-[20px] border border-border bg-card px-3 pt-4 pb-2">
          {txs === undefined ? (
            <div className="h-[168px]" />
          ) : (
            <div className="flex h-[168px] items-end gap-1.5">
              {months.map((m) => (
                <Bar
                  key={m.monthKey}
                  month={m}
                  peak={peak}
                  color={color}
                  isCurrent={m.monthKey === currentKey}
                  isHigh={m.total > 0 && m.monthKey === stats.highest?.monthKey}
                  isLow={m.monthKey === stats.lowest?.monthKey && stats.highest?.monthKey !== stats.lowest?.monthKey}
                  isSelected={m.monthKey === selectedMonth?.monthKey}
                  compact={range === 12}
                  onSelect={() => {
                    triggerHaptic('light')
                    setSelected(m.monthKey)
                  }}
                />
              ))}
            </div>
          )}

          {/* Average line legend + selected month */}
          {selectedMonth && (
            <div className="mt-2 flex items-center justify-between border-t border-border px-1 pt-2 text-[12px]">
              <span className="font-semibold text-text-muted">
                {monthLong(selectedMonth.monthKey)}
                {selectedMonth.monthKey === currentKey && <span className="text-text-hint"> · đang chạy</span>}
              </span>
              <span className="font-num font-black text-text">{formatShort(selectedMonth.total)}</span>
            </div>
          )}
        </div>

        {/* Stats */}
        {stats.highest ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Trung bình" value={formatShort(stats.average)} sub="mỗi tháng" />
            <Stat
              label="Nhiều nhất"
              value={formatShort(stats.highest.total)}
              sub={monthShort(stats.highest.monthKey) + '/' + stats.highest.monthKey.slice(2, 4)}
              icon={<TrendingUp size={12} aria-hidden />}
              tone="text-danger-text"
            />
            <Stat
              label="Ít nhất"
              value={formatShort(stats.lowest!.total)}
              sub={monthShort(stats.lowest!.monthKey) + '/' + stats.lowest!.monthKey.slice(2, 4)}
              icon={<TrendingDown size={12} aria-hidden />}
              tone="text-success"
            />
          </div>
        ) : null}
        <p className="mt-2 px-1 text-[11px] text-text-hint">
          Trung bình, nhiều nhất và ít nhất chỉ tính các tháng đã kết thúc.
        </p>
      </div>
    </>
  )
}

// ── Pieces ────────────────────────────────────────────────────

function Bar({
  month, peak, color, isCurrent, isHigh, isLow, isSelected, compact, onSelect,
}: {
  month: MonthTotal
  peak: number
  color: string
  isCurrent: boolean
  isHigh: boolean
  isLow: boolean
  isSelected: boolean
  compact: boolean
  onSelect: () => void
}) {
  const frac = month.total / peak
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      aria-label={`${monthLong(month.monthKey)}: ${formatShort(month.total)}${isCurrent ? ', tháng đang chạy' : ''}`}
      className="!min-h-0 flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
    >
      {!compact && (
        <span
          className={cn(
            'font-num text-[10px] font-bold',
            isHigh ? 'text-danger-text' : isLow ? 'text-success' : isSelected ? 'text-text' : 'text-text-hint',
          )}
        >
          {month.total > 0 ? formatShort(month.total) : '0'}
        </span>
      )}
      <div className="relative flex w-full flex-1 items-end justify-center">
        <motion.div
          className={cn('w-full max-w-[34px] rounded-[8px]', isSelected && 'ring-2 ring-offset-2 ring-offset-card')}
          style={{
            height: `${Math.max(frac * 100, month.total > 0 ? 4 : 2)}%`,
            originY: 1,
            background: isCurrent
              ? `repeating-linear-gradient(135deg, ${tint(color, 70)} 0 5px, ${tint(color, 40)} 5px 10px)`
              : isSelected ? color : tint(color, 55),
            ['--tw-ring-color' as string]: color,
          }}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.5 }}
        />
      </div>
      <span
        className={cn(
          'text-[10px] font-bold',
          compact && isHigh ? 'text-danger-text' : compact && isLow ? 'text-success' : isSelected ? 'text-text' : 'text-text-hint',
        )}
      >
        {monthShort(month.monthKey)}
      </span>
    </button>
  )
}

function Stat({ label, value, sub, icon, tone }: { label: string; value: string; sub: string; icon?: ReactNode; tone?: string }) {
  return (
    <div className="rounded-[16px] border border-border bg-card px-3 py-2.5">
      <p className={cn('flex items-center gap-1 text-[11px] font-bold', tone ?? 'text-text-muted')}>
        {icon}
        {label}
      </p>
      <p className="mt-0.5 font-num text-[16px] font-black text-text">{value}</p>
      <p className="text-[10px] font-medium text-text-hint">{sub}</p>
    </div>
  )
}
