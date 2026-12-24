import { ChevronLeft, ChevronRight } from 'lucide-react'
import { triggerHaptic } from '@/lib/haptic'

interface MonthSwitcherProps {
  /** Selectable months, oldest first */
  monthKeys: string[]
  value: string
  onChange: (monthKey: string) => void
}

const arrowClass =
  'relative !min-h-0 flex size-9 items-center justify-center rounded-full text-text-muted transition active:scale-90 active:bg-fill-strong disabled:opacity-30 after:absolute after:-inset-1 after:content-[""]'

/** ‹ Tháng 12 › — tapping the label returns to the current month. */
export function MonthSwitcher({ monthKeys, value, onChange }: MonthSwitcherProps) {
  const index = monthKeys.indexOf(value)
  const current = monthKeys[monthKeys.length - 1]
  const [year, month] = value.split('-')
  const go = (key: string | undefined) => {
    if (!key || key === value) return
    triggerHaptic('light')
    onChange(key)
  }

  return (
    <div className="flex items-center rounded-full border border-border bg-card p-0.5">
      <button type="button" aria-label="Tháng trước" disabled={index <= 0} onClick={() => go(monthKeys[index - 1])} className={arrowClass}>
        <ChevronLeft size={18} />
      </button>
      <button
        type="button"
        onClick={() => go(current)}
        aria-label={value === current ? `Tháng ${Number(month)}/${year}` : `Tháng ${Number(month)}/${year}, chạm để về tháng này`}
        className="!min-h-0 h-9 min-w-19 text-center text-[13px] font-bold text-text"
      >
        <span aria-live="polite">Tháng {Number(month)}</span>
        {year !== current.slice(0, 4) && <span className="block text-[11px] leading-none font-semibold text-text-hint">{year}</span>}
      </button>
      <button
        type="button"
        aria-label="Tháng sau"
        disabled={index >= monthKeys.length - 1}
        onClick={() => go(monthKeys[index + 1])}
        className={arrowClass}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
