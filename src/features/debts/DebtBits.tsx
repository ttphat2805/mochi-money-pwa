import { AlarmClock, Banknote, Package } from 'lucide-react'
import { cn, tint } from '@/lib/utils'
import { getDueLabel, getPersonColor, getPersonInitial, type DueState } from '@/lib/debt'
import type { DebtKind } from '@/types'

/** Round initial avatar with a stable per-person color. */
export function PersonAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const color = getPersonColor(name)
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-black"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        color,
        background: tint(color, 16),
        boxShadow: `inset 0 0 0 1.5px ${tint(color, 35)}`,
      }}
      aria-hidden="true"
    >
      {getPersonInitial(name)}
    </div>
  )
}

/** Small square icon for money vs item. */
export function KindIcon({ kind, color, size = 32 }: { kind: DebtKind; color: string; size?: number }) {
  const Icon = kind === 'item' ? Package : Banknote
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-[10px]"
      style={{ width: size, height: size, background: tint(color, 12) }}
      aria-hidden="true"
    >
      <Icon size={Math.round(size * 0.5)} color={color} strokeWidth={2.2} />
    </div>
  )
}

const DUE_STYLES: Record<DueState['kind'], string> = {
  none: '',
  overdue: 'bg-[#EF4444]/15 text-[#F87171] border-[#EF4444]/30',
  today: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30',
  soon: 'bg-[#F59E0B]/12 text-[#FBBF24] border-[#F59E0B]/25',
  later: 'bg-white/5 text-text-muted border-border',
}

/** Due-date pill; renders nothing when there is no due date. */
export function DueBadge({ due, className }: { due: DueState; className?: string }) {
  const label = getDueLabel(due)
  if (!label) return null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-[2px] text-[10px] font-bold leading-none whitespace-nowrap',
        DUE_STYLES[due.kind],
        className,
      )}
    >
      <AlarmClock size={10} strokeWidth={2.5} />
      {label}
    </span>
  )
}
