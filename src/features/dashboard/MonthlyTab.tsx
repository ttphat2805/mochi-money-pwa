import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Activity, BarChart3, ChevronRight, PieChart as PieChartIcon, Plus, ReceiptText } from 'lucide-react'
import { CategoryIcon } from '@/components/CategoryIcon'
import { CloseButton } from '@/components/CloseButton'
import { MochiMascot } from '@/components/MochiMascot'
import { SleepyMochi } from '@/components/SleepyMochi'
import type { CategorySpending, DashboardData } from '@/hooks/useDashboard'
import { FORECAST_MIN_DAYS, getSpendingForecast } from '@/lib/budget'
import { triggerHaptic } from '@/lib/haptic'
import { getMochiSays, type MochiMood } from '@/lib/mochiMood'
import { cn, formatShort, formatVND, getDaysInMonth, inkColor, tint } from '@/lib/utils'
import { useAppStore } from '@/stores/appStore'
import type { BudgetCategory } from '@/types'
import { CategoryTrendSheet } from './CategoryTrendSheet'
import { ChangeLabel } from './ChangeLabel'
import { MochiSays } from './MochiSays'
import { MoneyFlowCard } from './MoneyFlowCard'
import { MonthBars } from './MonthBars'
import { SpendingDonut } from './SpendingDonut'
import { StatCards } from './StatCards'

const CHART_MODES = [
  { id: 'distribution', label: 'Cơ cấu', Icon: PieChartIcon },
  { id: 'trend', label: 'Xu hướng', Icon: BarChart3 },
] as const

/** Slices below this share are merged: slivers turn into confetti on a thin ring */
const MIN_SLICE_SHARE = 0.03

interface MonthlyTabProps {
  data: DashboardData
  onShowHistory: () => void
  onClearCategory: () => void
}

export function MonthlyTab({ data, onShowHistory, onClearCategory }: MonthlyTabProps) {
  const [trendCat, setTrendCat] = useState<BudgetCategory | null>(null)
  const { monthTotal, settings, monthlyBudget, extraIncome, isCurrentMonth, selected, today } = data
  const [year, month] = data.monthKey.split('-').map(Number)
  const day = Number(today.slice(8, 10))
  const daysInMonth = getDaysInMonth(year, month)
  const hasIncome = !!settings?.income

  const says = getMochiSays({
    isCurrentMonth,
    total: monthTotal,
    prevTotal: data.prevTotal,
    budget: hasIncome ? monthlyBudget : 0,
    day,
    daysInMonth,
  })

  const openTrend = (category: BudgetCategory) => {
    triggerHaptic('light')
    setTrendCat(category)
  }

  if (selected?.category) {
    return (
      <CategoryFocus
        data={data}
        category={selected.category}
        mood={says.mood}
        onShowHistory={onShowHistory}
        onClear={onClearCategory}
      />
    )
  }
  if (monthTotal === 0) return <EmptyMonth isCurrentMonth={isCurrentMonth} month={month} />

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-32 animate-in fade-in duration-150">
      <MochiSays mood={says.mood} text={says.text} />
      <StatCards month={month} monthTotal={monthTotal} hasBudget={hasIncome} monthlyBudget={monthlyBudget} />
      <MoneyFlowCard month={month} monthTotal={monthTotal} settings={settings} extraIncome={extraIncome} />
      <SpendingCard data={data} mood={says.mood} onOpenTrend={openTrend} />
      {isCurrentMonth && (
        <ForecastCard total={monthTotal} day={day} daysInMonth={daysInMonth} budget={hasIncome ? monthlyBudget : 0} />
      )}
      {!isCurrentMonth && hasIncome && (
        <p className="px-4 text-center text-[12px] text-text-hint">Ngân sách tính theo thu nhập cố định đang cài hiện tại.</p>
      )}
      <CategoryTrendSheet category={trendCat} onClose={() => setTrendCat(null)} />
    </div>
  )
}

// ── One category (filter active) ──────────────────────────────

function CategoryFocus({
  data,
  category,
  mood,
  onShowHistory,
  onClear,
}: {
  data: DashboardData
  category: BudgetCategory
  mood: MochiMood
  onShowHistory: () => void
  onClear: () => void
}) {
  const { total, prevTotal, count } = data.selected!
  const ink = inkColor(category.color)
  const share = data.monthTotal > 0 ? Math.round((total / data.monthTotal) * 100) : 0

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-32 animate-in fade-in duration-150">
      <section className="glass rounded-[28px] p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[16px]" style={{ background: tint(category.color, 16) }}>
            <CategoryIcon icon={category.icon} size={22} color={ink} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[17px] font-bold text-text">{category.name}</h2>
            <p className="text-[12px] text-text-muted">
              {count} khoản · {share}% chi tiêu tháng {Number(data.monthKey.slice(5))}
            </p>
          </div>
          <CloseButton label="Bỏ lọc danh mục" onClick={onClear} />
        </div>
        <p className="font-num mt-4 text-[clamp(24px,8.2vw,32px)] leading-none font-black tracking-tight text-text">
          {formatVND(total)}
          <span className="ml-0.5 text-[16px] font-semibold text-text-muted">đ</span>
        </p>
        {(total > 0 || prevTotal > 0) && (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[12px] text-text-hint">
            <ChangeLabel current={total} previous={prevTotal} className="text-[12px]" />
            {prevTotal > 0 && getCompareText(data)}
          </p>
        )}
      </section>

      <section className="glass rounded-[28px] p-5">
        <h2 className="mb-3 text-[15px] font-bold text-text">6 tháng gần đây</h2>
        <MonthBars key={`${category.id}-${data.monthKey}`} months={data.trend} color={category.color} mood={mood} />
      </section>

      {count > 0 && (
        <button
          type="button"
          onClick={onShowHistory}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-accent text-[14px] font-bold text-on-accent shadow-accent transition-transform active:scale-[0.98]"
        >
          <ReceiptText size={17} aria-hidden />
          Xem {count} giao dịch
        </button>
      )}
    </div>
  )
}

function getCompareText(data: DashboardData): string {
  const prevMonth = Number(data.prevMonthKey.slice(5))
  return data.prevEndDay == null ? `so với tháng ${prevMonth}` : `so với 1–${data.prevEndDay}/${prevMonth}`
}

// ── Spending breakdown / trend ────────────────────────────────

function SpendingCard({
  data,
  mood,
  onOpenTrend,
}: {
  data: DashboardData
  mood: MochiMood
  onOpenTrend: (category: BudgetCategory) => void
}) {
  const chartMode = useAppStore((s) => s.dashboardChartMode)
  const setChartMode = useAppStore((s) => s.setDashboardChartMode)
  const { byCategory, monthTotal, prevTotal, skipped } = data

  const slices = useMemo(() => {
    const all = byCategory.map((c) => ({ key: c.category.id!, value: c.total, color: c.category.color }))
    const small = all.filter((s) => s.value / monthTotal < MIN_SLICE_SHARE)
    if (small.length < 2) return all
    return [
      ...all.filter((s) => s.value / monthTotal >= MIN_SLICE_SHARE),
      { key: 'other', value: small.reduce((s, x) => s + x.value, 0), color: 'var(--color-text-hint)' },
    ]
  }, [byCategory, monthTotal])

  return (
    <section className="glass rounded-[28px] p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold whitespace-nowrap text-text">{chartMode === 'trend' ? '6 tháng' : 'Tiền đi đâu?'}</h2>
        <div role="tablist" aria-label="Kiểu biểu đồ" className="flex shrink-0 rounded-full bg-fill p-0.5">
          {CHART_MODES.map(({ id, label, Icon }) => {
            const isActive = chartMode === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (isActive) return
                  triggerHaptic('light')
                  setChartMode(id)
                }}
                className={cn(
                  'relative !min-h-0 flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[12px] min-[360px]:px-3 font-bold transition-colors after:absolute after:-inset-y-1 after:inset-x-0',
                  isActive ? 'text-on-accent' : 'text-text-muted',
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="dashboard-chart-pill"
                    className="absolute inset-0 rounded-full bg-accent"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon size={14} strokeWidth={2.5} className="relative max-[359px]:hidden" aria-hidden />
                <span className="relative">{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {chartMode === 'trend' ? (
        <div className="mt-4">
          <MonthBars key={data.monthKey} months={data.trend} color="var(--color-accent)" mood={mood} />
          {prevTotal > 0 && (
            <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 rounded-2xl bg-fill px-3 py-2.5 text-[12px] text-text-muted">
              <ChangeLabel current={monthTotal} previous={prevTotal} className="text-[13px]" />
              {getCompareText(data)}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="mt-4">
            <SpendingDonut
              key={data.monthKey}
              slices={slices}
              label={`Cơ cấu chi tiêu: ${byCategory.map((c) => `${c.category.name} ${c.pct}%`).join(', ')}`}
            >
              <MochiMascot size={54} mood={mood} withCoin={false} />
              <span className="mt-1 text-[12px] font-semibold text-text-muted">Đã chi</span>
              <span className="font-num text-[22px] leading-tight font-black tracking-tight text-text">{formatShort(monthTotal)}</span>
            </SpendingDonut>
          </div>
          <p className="mt-4 text-center text-[12px] text-text-hint">
            {prevTotal > 0 ? `Thay đổi ${getCompareText(data)}` : 'Chạm danh mục để xem theo tháng'}
          </p>
          <div className="-mx-1 mt-2 divide-y divide-border">
            {byCategory.map((item) => (
              <CategoryRow key={item.category.id} item={item} showChange={prevTotal > 0} onOpen={onOpenTrend} />
            ))}
          </div>
          {skipped.length > 0 && (
            <div className="mt-3 rounded-[20px] bg-fill p-3">
              <p className="mb-1 px-1 text-[13px] font-bold text-text">{data.isCurrentMonth ? 'Tháng này chưa chi' : 'Tháng này không chi'}</p>
              {skipped.map(({ category, prevTotal: prev }) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => onOpenTrend(category)}
                  aria-label={`Xem ${category.name} theo tháng`}
                  className="flex w-full items-center gap-2.5 rounded-[12px] px-1 py-1.5 text-left active:bg-fill-strong"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px]" style={{ background: tint(category.color, 16) }}>
                    <CategoryIcon icon={category.icon} size={15} color={inkColor(category.color)} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-text">{category.name}</span>
                  <ChangeLabel current={0} previous={prev} />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}

function CategoryRow({
  item,
  showChange,
  onOpen,
}: {
  item: CategorySpending
  showChange: boolean
  onOpen: (category: BudgetCategory) => void
}) {
  const { category, total, pct, prevTotal } = item
  return (
    <button
      type="button"
      onClick={() => onOpen(category)}
      aria-label={`${category.name}, ${formatVND(total)}đ, ${pct}%. Xem theo tháng`}
      className="flex w-full items-center gap-3 px-1 py-3 text-left transition-colors active:bg-fill"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px]" style={{ background: tint(category.color, 16) }}>
        <CategoryIcon icon={category.icon} size={18} color={inkColor(category.color)} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="flex-1 truncate text-[14px] font-bold text-text">{category.name}</span>
          <span className="font-num shrink-0 text-[14px] font-bold text-text">{formatShort(total)}</span>
        </span>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-fill-strong" aria-hidden>
          <span className="block h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, background: category.color }} />
        </span>
        <span className="mt-1 flex items-center justify-between gap-2 text-[12px] text-text-hint">
          <span className="font-num">{pct}%</span>
          {showChange && <ChangeLabel current={total} previous={prevTotal} />}
        </span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-text-hint" aria-hidden />
    </button>
  )
}

// ── Forecast (running month only) ─────────────────────────────

function ForecastCard({ total, day, daysInMonth, budget }: { total: number; day: number; daysInMonth: number; budget: number }) {
  const forecast = getSpendingForecast(total, day, daysInMonth, budget)
  return (
    <section className="glass flex items-center gap-3 rounded-[24px] p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-accent-bg text-accent-dark" aria-hidden>
        <Activity size={18} />
      </span>
      {forecast ? (
        <>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-text-muted">Dự báo cuối tháng</p>
            <p className="font-num text-[18px] leading-tight font-black text-text">~{formatShort(forecast.projectedTotal)}</p>
            {forecast.vsBudget != null && (
              <p className={cn('text-[12px] font-semibold', forecast.vsBudget > 0 ? 'text-danger-text' : 'text-success')}>
                {forecast.vsBudget > 0
                  ? `Có thể vượt ngân sách ${formatShort(forecast.vsBudget)}`
                  : `Trong ngân sách, dư ~${formatShort(-forecast.vsBudget)}`}
              </p>
            )}
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[12px] text-text-hint">Trung bình</p>
            <p className="font-num text-[13px] font-bold text-text">{formatShort(forecast.dailyAverage)}/ngày</p>
          </div>
        </>
      ) : (
        <div>
          <p className="text-[13px] font-bold text-text">Chưa đủ dữ liệu dự báo</p>
          <p className="text-[12px] text-text-hint">Cần ít nhất {FORECAST_MIN_DAYS} ngày trong tháng</p>
        </div>
      )}
    </section>
  )
}

// ── Empty month ───────────────────────────────────────────────

function EmptyMonth({ isCurrentMonth, month }: { isCurrentMonth: boolean; month: number }) {
  const openQuickAdd = useAppStore((s) => s.openQuickAdd)
  return (
    <div className="flex flex-col items-center px-8 pt-16 pb-32 text-center animate-in fade-in duration-150">
      <SleepyMochi size={140} />
      <h2 className="mt-5 text-[18px] font-bold text-text">
        {isCurrentMonth ? 'Mochi đang ngủ khò' : `Tháng ${month} trống trơn`}
      </h2>
      <p className="mt-1.5 max-w-[260px] text-[14px] leading-relaxed text-text-muted">
        {isCurrentMonth ? 'Tháng này chưa có chi tiêu nào. Ghi một khoản để đánh thức Mochi nha!' : 'Không có khoản chi nào được ghi trong tháng này.'}
      </p>
      {isCurrentMonth && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic('medium')
            openQuickAdd()
          }}
          className="mt-6 flex h-12 items-center gap-2 rounded-full bg-accent px-6 text-[14px] font-bold text-on-accent shadow-accent transition-transform active:scale-95"
        >
          <Plus size={17} strokeWidth={2.75} aria-hidden />
          Ghi chi tiêu
        </button>
      )}
    </div>
  )
}
