import { useMemo } from 'react'
import { useCategoryStore } from '@/stores/categoryStore'
import type { BudgetCategory, Transaction } from '@/types'

export interface TransactionWithCategory extends Transaction {
  category: BudgetCategory | undefined
}

/** A month's transactions (from useDashboard), newest first, optionally one category. */
export function useHistory(monthTxs: Transaction[], categoryId: number | null): TransactionWithCategory[] {
  const categories = useCategoryStore((s) => s.categories)

  return useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]))
    return monthTxs
      .filter((tx) => categoryId == null || tx.categoryId === categoryId)
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .map((tx) => ({ ...tx, category: byId.get(tx.categoryId) }))
  }, [monthTxs, categoryId, categories])
}
