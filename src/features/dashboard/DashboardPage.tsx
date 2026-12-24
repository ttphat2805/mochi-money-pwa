import { useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { CategoryFilterChips } from '@/components/CategoryFilterChips'
import { useDashboard } from '@/hooks/useDashboard'
import { useShouldShowSkeleton } from '@/hooks/useShouldShowSkeleton'
import { useToday } from '@/hooks/useToday'
import { lastNMonthKeys } from '@/lib/compare'
import { triggerHaptic } from '@/lib/haptic'
import { HistoryTab } from './HistoryTab'
import { MonthlyTab } from './MonthlyTab'
import { MonthSwitcher } from './MonthSwitcher'
import { OverviewSkeleton } from './OverviewSkeleton'

type Tab = 'month' | 'history'

const TABS: { id: Tab; label: string }[] = [
  { id: 'month', label: 'Tổng kết' },
  { id: 'history', label: 'Lịch sử' },
]

/** How far back the month filter goes */
const MONTHS_BACK = 12

export function DashboardPage() {
  const today = useToday()
  const monthKeys = useMemo(() => lastNMonthKeys(today, MONTHS_BACK), [today])
  const [activeTab, setActiveTab] = useState<Tab>('month')
  // One filter for both tabs. null = the current month, so it follows midnight.
  const [pickedMonth, setPickedMonth] = useState<string | null>(null)
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const monthKey = pickedMonth ?? today.slice(0, 7)
  const data = useDashboard(monthKey, categoryId)
  const showSkeleton = useShouldShowSkeleton(!data)
  const scrollRef = useRef<HTMLDivElement>(null)

  const selectCategory = (id: number | null) => {
    setCategoryId(id)
    scrollRef.current?.scrollTo({ top: 0 })
  }

  const showTab = (tab: Tab) => {
    if (tab === activeTab) return
    triggerHaptic('light')
    setActiveTab(tab)
    scrollRef.current?.scrollTo({ top: 0 })
  }

  return (
    <div className="flex h-full flex-col">
      <header className="safe-top flex items-center justify-between gap-3 px-5 pb-3">
        <h1 className="text-[22px] font-semibold tracking-tight">Tổng quan</h1>
        <MonthSwitcher
          monthKeys={monthKeys}
          value={monthKey}
          onChange={(key) => setPickedMonth(key === today.slice(0, 7) ? null : key)}
        />
      </header>

      {/* Sub-tabs — segmented control with sliding pill */}
      <div role="tablist" className="mx-4 mb-1 flex rounded-full border border-border/60 bg-surface p-1">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              id={`dashboard-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => showTab(tab.id)}
              className="relative h-10 flex-1 rounded-full text-[13px] font-bold"
              style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}
            >
              {isActive && (
                <motion.span
                  layoutId="dashboard-tab-pill"
                  className="absolute inset-0 rounded-full bg-accent shadow-sm"
                  transition={{ type: 'tween', duration: 0.2, ease: 'easeOut' }}
                />
              )}
              <span className={`relative z-10 transition-colors duration-150 ${isActive ? 'text-white' : 'text-text-muted'}`}>
                {tab.label}
              </span>
            </button>
          )
        })}
      </div>

      {/* Scrollable content — data is live (useLiveQuery), so no pull-to-refresh */}
      <div ref={scrollRef} data-main-scroll className="relative flex-1 overflow-y-auto scrollbar-hide">
        {/* Scrolls away with the content; same row on both tabs, so it never jumps */}
        {data && data.filterCategories.length > 0 && (
          <CategoryFilterChips
            className="pt-2"
            categories={data.filterCategories.map((c) => c.category)}
            selectedId={categoryId}
            onSelect={selectCategory}
          />
        )}
        {!data ? (
          // Skeleton after a short delay, nothing before — never zeros
          showSkeleton ? <OverviewSkeleton /> : null
        ) : activeTab === 'history' ? (
          <HistoryTab data={data} categoryId={categoryId} onClearCategory={() => selectCategory(null)} />
        ) : (
          <MonthlyTab data={data} onShowHistory={() => showTab('history')} onClearCategory={() => selectCategory(null)} />
        )}
      </div>
    </div>
  )
}
