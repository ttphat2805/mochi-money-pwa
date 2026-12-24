import { ChevronRight, Trophy } from 'lucide-react'
import type { BorrowerStats } from '@/lib/debt'
import { triggerHaptic } from '@/lib/haptic'
import { formatVND } from '@/lib/utils'
import { PersonAvatar } from './DebtBits'

/** Who has borrowed the most from me in total (repaid or not). Opens the full lending history. */
export function TopBorrowerCard({ borrower, onOpen }: { borrower: BorrowerStats; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic('light')
        onOpen()
      }}
      className="flex w-full items-center gap-3 rounded-[20px] border border-border bg-card px-4 py-2.5 text-left transition-colors active:bg-surface2"
    >
      <PersonAvatar name={borrower.name} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 text-[12px] font-semibold text-text-muted">
          <Trophy size={13} strokeWidth={2.5} className="shrink-0 text-warning-text" aria-hidden />
          <span className="truncate">Mượn nhiều nhất</span>
        </span>
        <span className="block truncate text-[15px] font-bold text-text">{borrower.name}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="font-num block text-[clamp(12px,3.6vw,14px)] font-bold text-text">
          {borrower.totalLent > 0 ? `${formatVND(borrower.totalLent)}đ` : `${borrower.itemCount} món đồ`}
        </span>
        <span className="block text-[12px] text-text-hint">tổng {borrower.count} lần</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-text-hint" aria-hidden />
      <span className="sr-only">Xem lịch sử cho mượn</span>
    </button>
  )
}
