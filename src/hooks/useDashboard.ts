import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { getMonthlyBudget } from '@/lib/budget'
import { lastNMonthKeys, samePeriodLastMonth, sumByCategory, sumByMonth } from '@/lib/compare'
import { useToday } from '@/hooks/useToday'
import { useCategoryStore } from '@/stores/categoryStore'
import type { BudgetCategory } from '@/types'

/** Months shown in the trend chart, ending with the selected month */
const TREND_MONTHS = 6

export interface CategorySpending {
  category: BudgetCategory
  total: number
  /** Share of the month's spending, 0–100 */
  pct: number
  /** Same category in the comparison period */
  prevTotal: number
}

export interface TopCategoryItem {
  category: BudgetCategory
  total: number
  pct: number
}

const sumValues = (m: Map<number, number>) => [...m.values()].reduce((s, v) => s + v, 0)

/**
 * Everything the Overview page shows for one month, from a single live query
 * over the last {@link TREND_MONTHS} months. Pass a category to narrow the
 * trend and the comparison to it.
 */
export function useDashboard(monthKey: string, categoryId: number | null) {
  const today = useToday()
  const categories = useCategoryStore((s) => s.categories)

  // The result carries its month: while another month loads, the previous one
  // stays on screen as a whole instead of flashing zeros under a new title.
  const raw = useLiveQuery(async () => {
    const keys = lastNMonthKeys(monthKey, TREND_MONTHS)
    const [txs, extraIncomes, settings] = await Promise.all([
      db.transactions
        .where('date').between(`${keys[0]}-01`, `${monthKey}-32`, true, false)
        .filter((tx) => !tx.deletedAt)
        .toArray(),
      db.extraIncomes.where('monthKey').equals(monthKey).toArray(),
      db.settings.toCollection().first(),
    ])
    return { monthKey, keys, txs, extraIncome: extraIncomes.reduce((s, e) => s + e.amount, 0), settings: settings ?? null }
  }, [monthKey])

  return useMemo(() => {
    if (!raw) return null
    const { txs, keys, settings, extraIncome } = raw
    const isCurrentMonth = raw.monthKey === today.slice(0, 7)

    // The running month is compared with the same days last month; a finished
    // month with the whole month before it
    const prevKey = lastNMonthKeys(raw.monthKey, 2)[0]
    const period = isCurrentMonth ? samePeriodLastMonth(today) : { from: `${prevKey}-01`, to: `${prevKey}-31`, endDay: null }

    const monthTxs = txs.filter((t) => t.date.startsWith(raw.monthKey))
    const totals = sumByCategory(monthTxs)
    const prevTotals = sumByCategory(txs.filter((t) => t.date >= period.from && t.date <= period.to))
    const monthTotal = sumValues(totals)
    const prevTotal = sumValues(prevTotals)

    const byCategory: CategorySpending[] = categories
      .filter((c) => (totals.get(c.id!) ?? 0) > 0)
      .map((category) => {
        const total = totals.get(category.id!) ?? 0
        return { category, total, pct: Math.round((total / monthTotal) * 100), prevTotal: prevTotals.get(category.id!) ?? 0 }
      })
      .sort((a, b) => b.total - a.total)

    // Spent in the comparison period but not (yet) in this month
    const skipped = categories
      .filter((c) => !totals.has(c.id!) && (prevTotals.get(c.id!) ?? 0) > 0)
      .map((category) => ({ category, prevTotal: prevTotals.get(category.id!)! }))
      .sort((a, b) => b.prevTotal - a.prevTotal)

    // Filter options, biggest first: categories used this month (notes included, they are in the
    // history), plus the active filter so it can always be switched off
    const usedIds = new Set(monthTxs.map((t) => t.categoryId))
    const filterCategories = categories
      .filter((c) => usedIds.has(c.id!) || c.id === categoryId)
      .map((category) => ({ category, total: totals.get(category.id!) ?? 0 }))
      .sort((a, b) => b.total - a.total)

    return {
      monthKey: raw.monthKey,
      isCurrentMonth,
      today,
      settings,
      extraIncome,
      monthlyBudget: getMonthlyBudget({ income: settings?.income, extraIncome, savingTarget: settings?.savingTarget }),
      monthTxs,
      monthTotal,
      prevTotal,
      prevMonthKey: prevKey,
      /** Last day included in the comparison; null = the whole month */
      prevEndDay: period.endDay,
      byCategory,
      skipped,
      filterCategories,
      trend: sumByMonth(categoryId == null ? txs : txs.filter((t) => t.categoryId === categoryId), keys),
      selected:
        categoryId == null
          ? null
          : {
              category: categories.find((c) => c.id === categoryId),
              total: totals.get(categoryId) ?? 0,
              prevTotal: prevTotals.get(categoryId) ?? 0,
              count: monthTxs.filter((t) => t.categoryId === categoryId && !t.isNote).length,
            },
    }
  }, [raw, categories, categoryId, today])
}

export type DashboardData = NonNullable<ReturnType<typeof useDashboard>>
