import { motion, useReducedMotion } from 'framer-motion'
import { MochiMascot } from '@/components/MochiMascot'
import type { MonthTotal } from '@/lib/compare'
import type { MochiMood } from '@/lib/mochiMood'
import { cn, formatShort, getMonthLabel, tint } from '@/lib/utils'
import { EASE_OUT } from './motion'

const BAR_AREA = 132

/** Spending per month as rounded bars; Mochi sits on the selected (last) month. */
export function MonthBars({ months, color, mood }: { months: MonthTotal[]; color: string; mood: MochiMood }) {
  const reduce = useReducedMotion()
  const peak = Math.max(1, ...months.map((m) => m.total))
  const last = months.length - 1

  return (
    <ul className="flex items-end gap-1 min-[360px]:gap-2" aria-label="Chi tiêu theo tháng">
      {months.map((m, i) => {
        const active = i === last
        return (
          <li key={m.monthKey} className="flex min-w-0 flex-1 flex-col items-center">
            {active && <MochiMascot size={38} withCoin={false} mood={mood} className="-mb-0.5" />}
            <span className={cn('font-num text-[11px] tracking-tighter', active ? 'font-black text-text' : 'font-semibold text-text-hint')}>
              {m.total > 0 ? formatShort(m.total) : '–'}
            </span>
            <motion.div
              className="mt-1 w-full max-w-9 origin-bottom rounded-[12px]"
              style={{ height: Math.max(8, (m.total / peak) * BAR_AREA), background: active ? color : tint(color, 24) }}
              initial={reduce ? false : { scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.45, delay: i * 0.03, ease: EASE_OUT }}
            />
            <span className={cn('mt-1.5 text-[12px]', active ? 'font-bold text-text' : 'font-medium text-text-muted')}>
              {getMonthLabel(m.monthKey)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
