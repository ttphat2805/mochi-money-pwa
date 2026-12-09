/**
 * Month-over-month comparison helpers. Month-to-date is always compared with
 * the SAME PERIOD of last month (day 1 … same day), never with the whole
 * previous month — on the 9th, "this month" has 9 days of spending and
 * comparing it with 31 days would always look like a drop.
 */
import { getDaysInMonth } from './utils'
import type { Transaction } from '@/types'

/** 'YYYY-MM' → previous 'YYYY-MM' */
export function getPrevMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

/**
 * Last month's date range matching month-to-date at `today` ('YYYY-MM-DD').
 * The end day is clamped to last month's length (Mar 31 → Feb 28/29).
 */
export function samePeriodLastMonth(today: string): { from: string; to: string; endDay: number } {
  const prev = getPrevMonthKey(today.slice(0, 7))
  const [py, pm] = prev.split('-').map(Number)
  const endDay = Math.min(Number(today.slice(8, 10)), getDaysInMonth(py, pm))
  return { from: `${prev}-01`, to: `${prev}-${String(endDay).padStart(2, '0')}`, endDay }
}

/** Spending per category — skips notes and soft-deleted rows. */
export function sumByCategory(
  txs: readonly Pick<Transaction, 'categoryId' | 'amount' | 'isNote' | 'deletedAt'>[],
): Map<number, number> {
  const acc = new Map<number, number>()
  for (const tx of txs) {
    if (tx.isNote || tx.deletedAt) continue
    acc.set(tx.categoryId, (acc.get(tx.categoryId) ?? 0) + tx.amount)
  }
  return acc
}

export interface Change {
  /** current − previous (positive = spent more) */
  diff: number
  /** Relative change in %, rounded; null when there is nothing to compare with */
  pct: number | null
}

export function monthChange(current: number, previous: number): Change {
  const diff = current - previous
  return { diff, pct: previous > 0 ? Math.round((diff / previous) * 100) : null }
}

/** The last `n` month keys ending with `today`'s month, oldest first. */
export function lastNMonthKeys(today: string, n: number): string[] {
  const keys = [today.slice(0, 7)]
  while (keys.length < n) keys.unshift(getPrevMonthKey(keys[0]))
  return keys
}

export interface MonthTotal {
  monthKey: string
  total: number
}

/** Spending per month for the given keys (zero-filled); skips notes and deleted rows. */
export function sumByMonth(
  txs: readonly Pick<Transaction, 'date' | 'amount' | 'isNote' | 'deletedAt'>[],
  monthKeys: readonly string[],
): MonthTotal[] {
  const acc = new Map(monthKeys.map((k) => [k, 0]))
  for (const tx of txs) {
    if (tx.isNote || tx.deletedAt) continue
    const k = tx.date.slice(0, 7)
    const v = acc.get(k)
    if (v !== undefined) acc.set(k, v + tx.amount)
  }
  return monthKeys.map((monthKey) => ({ monthKey, total: acc.get(monthKey)! }))
}

export interface TrendStats {
  /** Average of the complete months (current month excluded) */
  average: number
  highest: MonthTotal | null
  lowest: MonthTotal | null
}

/**
 * Stats over complete months only: the running month is partial and would
 * always look like the "lowest". Leading empty months (before the first
 * spending, e.g. before the app was used) are skipped too. Ties go to the
 * most recent month.
 */
export function trendStats(months: readonly MonthTotal[], currentMonthKey: string): TrendStats {
  const first = months.findIndex((m) => m.total > 0)
  const done = first < 0 ? [] : months.slice(first).filter((m) => m.monthKey !== currentMonthKey)
  if (done.length === 0) return { average: 0, highest: null, lowest: null }
  let highest = done[0]
  let lowest = done[0]
  for (const m of done) {
    if (m.total >= highest.total) highest = m
    if (m.total <= lowest.total) lowest = m
  }
  const average = Math.round(done.reduce((s, m) => s + m.total, 0) / done.length)
  return { average, highest, lowest }
}
