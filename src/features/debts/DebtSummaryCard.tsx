import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AlarmClock, ArrowDownLeft, ArrowUpRight, Package } from 'lucide-react'
import { formatShort, tint } from '@/lib/utils'
import { AnimatedVND } from './AnimatedVND'
import { DEBT_COLORS } from '@/lib/debt'
import type { DebtTotals } from '@/hooks/useDebts'

/**
 * Two-sided balance hero: what others owe me vs what I owe.
 * The bar shows the split at a glance; net figure tells "who's ahead".
 */
export function DebtSummaryCard({ totals }: { totals: DebtTotals }) {
  const { lend, borrow } = totals
  const sum = lend + borrow
  const lendPct = sum > 0 ? (lend / sum) * 100 : 50
  const net = lend - borrow
  const items = totals.lendItems + totals.borrowItems

  return (
    <div
      className="relative overflow-hidden rounded-[24px] border border-white/10 p-4"
      style={{
        background: `radial-gradient(120% 90% at 0% 0%, ${tint(DEBT_COLORS.lend, 18)} 0%, transparent 55%),
                     radial-gradient(120% 90% at 100% 100%, ${tint(DEBT_COLORS.borrow, 16)} 0%, transparent 55%),
                     var(--color-card)`,
        boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <SideStat
          label="Người ta nợ mình"
          amount={lend}
          color={DEBT_COLORS.lend}
          icon={<ArrowUpRight size={13} strokeWidth={2.75} />}
        />
        <SideStat
          label="Mình nợ người ta"
          amount={borrow}
          color={DEBT_COLORS.borrow}
          icon={<ArrowDownLeft size={13} strokeWidth={2.75} />}
          alignRight
        />
      </div>

      {/* Split bar */}
      <div className="mt-4 flex h-2 gap-1 overflow-hidden rounded-full" aria-hidden="true">
        {sum === 0 ? (
          <div className="h-full flex-1 rounded-full bg-white/8" />
        ) : (
          <>
            <motion.div
              className="h-full rounded-full"
              style={{ background: DEBT_COLORS.lend }}
              initial={{ width: '50%' }}
              animate={{ width: `${lendPct}%` }}
              transition={{ type: 'spring', bounce: 0, duration: 0.8 }}
            />
            <div className="h-full flex-1 rounded-full" style={{ background: DEBT_COLORS.borrow }} />
          </>
        )}
      </div>

      {/* Footer: net + chips */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-text-muted text-[11px] font-semibold">
          {sum === 0 ? (
            'Sổ sạch trơn, không ai nợ ai ✨'
          ) : net === 0 ? (
            'Hai bên đang hoà'
          ) : (
            <>
              Ròng{' '}
              <span className="font-num font-bold" style={{ color: net > 0 ? DEBT_COLORS.lend : DEBT_COLORS.borrow }}>
                {net > 0 ? '+' : '−'}
                {formatShort(Math.abs(net))}
              </span>
            </>
          )}
        </span>
        <div className="flex-1" />
        {items > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/6 px-2 py-1 text-[10px] font-bold text-text-muted">
            <Package size={11} /> {items} món đồ
          </span>
        )}
        {totals.overdue > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EF4444]/15 px-2 py-1 text-[10px] font-bold text-[#F87171]">
            <AlarmClock size={11} /> {totals.overdue} quá hạn
          </span>
        )}
      </div>
    </div>
  )
}

function SideStat({
  label,
  amount,
  color,
  icon,
  alignRight,
}: {
  label: string
  amount: number
  color: string
  icon: ReactNode
  alignRight?: boolean
}) {
  return (
    <div className={alignRight ? 'text-right' : ''}>
      <div className={`flex items-center gap-1.5 ${alignRight ? 'justify-end' : ''}`}>
        <span
          className="flex size-5 items-center justify-center rounded-full"
          style={{ background: tint(color, 18), color }}
        >
          {icon}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-[0.8px] text-text-muted">{label}</span>
      </div>
      <p className="font-num mt-1.5 text-[24px] font-black leading-none tracking-tight" style={{ color }}>
        <AnimatedVND value={amount} />
        <span className="ml-0.5 text-[13px] font-semibold opacity-70">đ</span>
      </p>
    </div>
  )
}
