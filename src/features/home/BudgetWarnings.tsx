import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, AlertCircle } from 'lucide-react'
import { CloseButton } from '@/components/CloseButton'
import { formatBudgetPct, formatVND, getCurrentMonthString } from '@/lib/utils'
import type { BudgetCategory } from '@/types'

interface BudgetWarningsProps {
  warnings: { category: BudgetCategory; spent: number; pct: number }[]
}

type WarningLevel = 'near' | 'full' | 'over'

const DISMISS_KEY = 'budget-warnings-dismissed'
const EASE_OUT_IOS = [0.32, 0.72, 0, 1] as const

function getLevel(pct: number): WarningLevel {
  if (pct > 1) return 'over'
  if (pct >= 1) return 'full'
  return 'near'
}

/**
 * Dismissals are stored as categoryId → "YYYY-MM:level". A warning shows
 * again when it escalates (near → full → over) or a new month starts,
 * so closing "sắp vượt" never hides a real overspend.
 */
function useDismissedWarnings() {
  const [dismissed, setDismissed] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(DISMISS_KEY) ?? '{}') as Record<string, string>
    } catch {
      return {}
    }
  })

  const isDismissed = (categoryId: number, stamp: string) => dismissed[categoryId] === stamp

  const dismiss = (categoryId: number, stamp: string) => {
    const month = stamp.slice(0, 7)
    setDismissed((prev) => {
      // Keep only this month's entries so the map never grows
      const next = Object.fromEntries(Object.entries(prev).filter(([, v]) => v.startsWith(month)))
      next[categoryId] = stamp
      try {
        localStorage.setItem(DISMISS_KEY, JSON.stringify(next))
      } catch {
        // Storage full / private mode — dismissal still applies for this session
      }
      return next
    })
  }

  return { isDismissed, dismiss }
}

export function BudgetWarnings({ warnings }: BudgetWarningsProps) {
  const { isDismissed, dismiss } = useDismissedWarnings()
  const month = getCurrentMonthString()

  const visible = warnings
    .filter((w) => w.category.id != null)
    .map((w) => ({ ...w, stamp: `${month}:${getLevel(w.pct)}` }))
    .filter((w) => !isDismissed(w.category.id!, w.stamp))

  return (
    <div className="px-4 flex flex-col">
      <AnimatePresence initial={false}>
        {visible.map(({ category, spent, pct, stamp }) => {
          const level = getLevel(pct)
          const isOver = level === 'over'
          const overspentVND = category.limitPerMonth ? Math.max(0, spent - category.limitPerMonth) : 0
          // PCT formatted might include "Vượt " so we strip it to avoid duplication
          const pctFormattedStr = formatBudgetPct(pct * 100).replace('Vượt ', '')

          return (
            <motion.div
              key={category.id}
              layout
              initial={{ opacity: 0, height: 0, scale: 0.96 }}
              animate={{ opacity: 1, height: 'auto', scale: 1, transition: { duration: 0.35, ease: EASE_OUT_IOS } }}
              exit={{ opacity: 0, height: 0, scale: 0.96, transition: { duration: 0.25, ease: EASE_OUT_IOS } }}
              className="overflow-hidden"
            >
              <div className="pb-2">
                <div
                  className={`flex items-center gap-2.5 p-3 pr-2.5 rounded-[18px] shadow-sm border ${
                    isOver ? 'bg-danger/10 border-danger/30' : 'bg-accent/10 border-accent/30'
                  }`}
                >
                  <div
                    className={`size-7 rounded-full flex items-center justify-center shrink-0 ${
                      isOver ? 'bg-danger/20' : 'bg-accent/20'
                    }`}
                  >
                    {isOver ? (
                      <AlertCircle size={14} className="text-danger" />
                    ) : (
                      <AlertTriangle size={14} className="text-accent-dark" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4
                      className={`text-[11px] font-black uppercase tracking-wider leading-tight ${
                        isOver ? 'text-danger' : 'text-accent-dark'
                      }`}
                    >
                      {isOver ? 'Vượt ngân sách' : level === 'full' ? 'Đã đạt hạn mức' : 'Sắp vượt hạn mức'}
                    </h4>
                    {isOver ? (
                      <p className="text-[11px] text-danger/80 font-bold leading-tight truncate">
                        <span className="text-text font-black">{category.name}</span> vượt{' '}
                        <span className="font-black text-danger">{formatVND(overspentVND)}đ</span> ({pctFormattedStr})
                      </p>
                    ) : (
                      <p className="text-[11px] text-accent-dark font-bold leading-tight truncate">
                        <span className="text-text font-black">{category.name}</span> đã tiêu {pctFormattedStr}
                      </p>
                    )}
                  </div>
                  <CloseButton
                    size="sm"
                    label={`Ẩn cảnh báo ${category.name}`}
                    onClick={() => dismiss(category.id!, stamp)}
                  />
                </div>
              </div>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
