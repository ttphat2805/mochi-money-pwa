import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AlarmClock, ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { CuteDecor } from '@/components/CuteDecor'
import { formatVND } from '@/lib/utils'
import type { DebtTotals } from '@/hooks/useDebts'
import type { DebtDirection } from '@/types'
import { AnimatedVND } from './AnimatedVND'

// Fixed (not themed) arrow colors: they always sit on a white disc.
const LEND_ON_WHITE = '#047857'
const BORROW_ON_WHITE = '#E11D48'

function getCaption(totals: DebtTotals): string {
  const items = totals.lendItems + totals.borrowItems
  const net = totals.lend - totals.borrow
  if (totals.lend + totals.borrow === 0) {
    return items > 0 ? `Không nợ tiền, còn ${items} món đồ chưa trả` : 'Sổ sạch trơn, không ai nợ ai ✨'
  }
  if (net === 0) return 'Hai bên đang hoà'
  return net > 0 ? 'Người ta nợ mình nhiều hơn' : 'Mình đang nợ nhiều hơn'
}

/**
 * Debt-book hero: net balance as the headline, a split bar, then the exact
 * total of each side. Tapping a side jumps to its tab.
 */
export function DebtSummaryCard({
  totals,
  onSelect,
}: {
  totals: DebtTotals
  onSelect: (direction: DebtDirection) => void
}) {
  const { lend, borrow } = totals
  const sum = lend + borrow
  const lendPct = sum > 0 ? (lend / sum) * 100 : 50
  const net = lend - borrow

  return (
    <div className="glass-accent relative isolate overflow-hidden rounded-[24px] px-4 pt-4 pb-2 text-white">
      <CuteDecor scene="card" />
      {/* ── Net balance ── */}
      <div className="flex min-h-6 items-center justify-between gap-2">
        <p className="text-[13px] font-bold text-white/90">Số dư ròng</p>
        {totals.overdue > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-danger px-2.5 py-1 text-[12px] leading-none font-bold text-white">
            <AlarmClock size={12} strokeWidth={2.5} aria-hidden /> {totals.overdue} quá hạn
          </span>
        )}
      </div>
      <p className="font-num mt-1 text-[clamp(24px,8.2vw,32px)] leading-none font-black tracking-tight">
        {net > 0 ? '+' : net < 0 ? '−' : ''}
        <AnimatedVND value={Math.abs(net)} />
        <span className="ml-0.5 text-[16px] font-semibold text-white/80">đ</span>
      </p>
      <p className="mt-1.5 text-[12px] font-medium text-white/90">{getCaption(totals)}</p>

      {/* ── Split bar ── */}
      <div className="mt-3 flex h-1.5 gap-1 overflow-hidden rounded-full" aria-hidden="true">
        {sum === 0 ? (
          <div className="h-full flex-1 rounded-full bg-white/25" />
        ) : (
          <>
            <motion.div
              className="h-full rounded-full bg-white"
              initial={{ width: '50%' }}
              animate={{ width: `${lendPct}%` }}
              transition={{ type: 'spring', bounce: 0, duration: 0.8 }}
            />
            <div className="h-full flex-1 rounded-full bg-white/30" />
          </>
        )}
      </div>

      {/* ── Two sides ── */}
      <div className="mt-1 grid grid-cols-2 gap-3">
        <SideButton
          label="Người ta nợ mình"
          amount={lend}
          items={totals.lendItems}
          icon={<ArrowUpRight size={12} strokeWidth={3} color={LEND_ON_WHITE} />}
          onClick={() => onSelect('lend')}
        />
        <SideButton
          label="Mình nợ người ta"
          amount={borrow}
          items={totals.borrowItems}
          icon={<ArrowDownLeft size={12} strokeWidth={3} color={BORROW_ON_WHITE} />}
          onClick={() => onSelect('borrow')}
        />
      </div>
    </div>
  )
}

function SideButton({
  label,
  amount,
  items,
  icon,
  onClick,
}: {
  label: string
  amount: number
  items: number
  icon: ReactNode
  onClick: () => void
}) {
  return (
    <button type="button" onClick={onClick} className="flex min-w-0 flex-col items-stretch justify-start rounded-xl py-2 text-left active:opacity-70">
      <span className="flex items-center gap-1.5">
        <span className="flex size-4.5 shrink-0 items-center justify-center rounded-full bg-white" aria-hidden>
          {icon}
        </span>
        <span className="truncate text-[12px] font-semibold text-white/90">{label}</span>
      </span>
      <span className="font-num mt-1 block text-[clamp(13px,4.1vw,16px)] leading-tight font-bold tracking-tight">{formatVND(amount)}đ</span>
      {items > 0 && <span className="block text-[12px] font-medium text-white/90">+ {items} món đồ</span>}
    </button>
  )
}
