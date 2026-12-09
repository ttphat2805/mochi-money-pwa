import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AlarmClock, ArrowDownLeft, ArrowUpRight, Package, Scale } from 'lucide-react'
import { formatShort } from '@/lib/utils'
import { AnimatedVND } from './AnimatedVND'
import type { DebtTotals } from '@/hooks/useDebts'

// Fixed (not themed) arrow colors: they always sit on a white disc.
const LEND_ON_WHITE = '#047857'
const BORROW_ON_WHITE = '#E11D48'

/**
 * Debt-book hero on an accent gradient (soft-UI reference): the net balance
 * is the headline, the two sides sit in frosted tiles below, and the split
 * bar shows who is ahead at a glance.
 */
export function DebtSummaryCard({ totals }: { totals: DebtTotals }) {
  const { lend, borrow } = totals
  const sum = lend + borrow
  const lendPct = sum > 0 ? (lend / sum) * 100 : 50
  const net = lend - borrow
  const items = totals.lendItems + totals.borrowItems

  const caption =
    sum === 0
      ? 'Sổ sạch trơn, không ai nợ ai ✨'
      : net === 0
        ? 'Hai bên đang hoà'
        : net > 0
          ? 'Người ta nợ mình nhiều hơn'
          : 'Mình đang nợ nhiều hơn'

  return (
    <div className="glass-accent relative overflow-hidden rounded-[28px] p-5 text-white">
      {/* Decorative glow */}
      <div className="pointer-events-none absolute -top-16 -right-12 size-44 rounded-full bg-white/20 blur-3xl" aria-hidden />

      {/* ── Net balance ── */}
      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-white/85">
            <Scale size={13} strokeWidth={2.5} aria-hidden />
            Số dư ròng
          </p>
          <p className="font-num mt-1.5 text-[34px] font-black leading-none tracking-tight">
            {net > 0 ? '+' : net < 0 ? '−' : ''}
            <AnimatedVND value={Math.abs(net)} />
            <span className="ml-0.5 text-[16px] font-semibold text-white/75">đ</span>
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-white/80">{caption}</p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {totals.overdue > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-danger px-2.5 py-1 text-[10px] font-black text-white shadow-[0_6px_14px_-6px_rgba(0,0,0,0.4)]">
              <AlarmClock size={11} strokeWidth={2.75} aria-hidden /> {totals.overdue} quá hạn
            </span>
          )}
          {items > 0 && (
            <span className="glass-on-accent inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold">
              <Package size={11} aria-hidden /> {items} món đồ
            </span>
          )}
        </div>
      </div>

      {/* ── Split bar ── */}
      <div className="relative mt-4 flex h-2 gap-1 overflow-hidden rounded-full" aria-hidden="true">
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
      <div className="relative mt-4 grid grid-cols-2 gap-2.5">
        <SideTile
          label="Người ta nợ mình"
          amount={lend}
          icon={<ArrowUpRight size={14} strokeWidth={2.75} color={LEND_ON_WHITE} />}
        />
        <SideTile
          label="Mình nợ người ta"
          amount={borrow}
          icon={<ArrowDownLeft size={14} strokeWidth={2.75} color={BORROW_ON_WHITE} />}
        />
      </div>
    </div>
  )
}

function SideTile({ label, amount, icon }: { label: string; amount: number; icon: ReactNode }) {
  return (
    <div className="glass-on-accent rounded-[20px] px-3 py-2.5">
      <div className="flex items-center gap-1.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white" aria-hidden>
          {icon}
        </span>
        <span className="truncate text-[11px] font-semibold text-white/85">{label}</span>
      </div>
      <p className="font-num mt-1.5 text-[18px] font-black leading-none tracking-tight">
        {formatShort(amount).replace(/đ$/, '')}
        <span className="ml-0.5 text-[11px] font-medium text-white/75">đ</span>
      </p>
    </div>
  )
}
