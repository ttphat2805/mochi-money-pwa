import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { monthChange } from '@/lib/compare'
import { cn, formatShort } from '@/lib/utils'

/**
 * "↓ 120k · −35%" (green, spent less) / "↑ 50k · +28%" (red, spent more)
 * versus last month's same period. Spending going DOWN is the good case.
 */
export function ChangeLabel({ current, previous, className }: { current: number; previous: number; className?: string }) {
  if (previous <= 0) {
    return <span className={cn('text-[11px] font-semibold text-text-hint', className)}>Mới tháng này</span>
  }
  const { diff, pct } = monthChange(current, previous)
  if (diff === 0) {
    return (
      <span className={cn('inline-flex items-center gap-0.5 text-[11px] font-semibold text-text-hint', className)}>
        <Minus size={11} aria-hidden /> Không đổi
      </span>
    )
  }
  const less = diff < 0
  const Icon = less ? TrendingDown : TrendingUp
  return (
    <span
      className={cn('inline-flex items-center gap-1 text-[11px] font-bold', less ? 'text-success' : 'text-danger-text', className)}
      aria-label={`${less ? 'Ít hơn' : 'Nhiều hơn'} ${formatShort(Math.abs(diff))} so với cùng kỳ tháng trước`}
    >
      <Icon size={12} strokeWidth={2.6} aria-hidden />
      <span className="font-num">{formatShort(Math.abs(diff))}</span>
      {pct !== null && <span className="font-num opacity-80">· {pct > 0 ? '+' : '−'}{Math.abs(pct)}%</span>}
    </span>
  )
}
