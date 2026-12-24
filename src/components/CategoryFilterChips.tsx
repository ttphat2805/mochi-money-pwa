import { CategoryIcon } from '@/components/CategoryIcon'
import { triggerHaptic } from '@/lib/haptic'
import { cn, inkColor, tint } from '@/lib/utils'
import type { BudgetCategory } from '@/types'
import { LayoutGrid } from 'lucide-react'
import * as React from 'react'

interface CategoryFilterChipsProps {
  categories: BudgetCategory[]
  selectedId: number | null
  onSelect: (id: number | null) => void
  className?: string
}

/**
 * One-tap category filter: a row of round icons with the name underneath.
 * Narrow items keep 5-6 categories in view, and items never change size, so
 * the row stays stable. Tap the active one again to clear it.
 */
export function CategoryFilterChips({
  categories,
  selectedId,
  onSelect,
  className,
}: CategoryFilterChipsProps) {
  const scrollerRef = React.useRef<HTMLDivElement>(null)
  const chipRefs = React.useRef(new Map<string, HTMLButtonElement>())

  const activeKey = selectedId == null ? 'all' : String(selectedId)

  // Bring the selected chip into view — but only when it's actually cut off
  // at an edge, so taps on visible chips don't move the row at all
  React.useEffect(() => {
    const scroller = scrollerRef.current
    const chip = chipRefs.current.get(activeKey)
    if (!scroller || !chip) return
    const margin = 24
    const chipLeft = chip.offsetLeft
    const chipRight = chipLeft + chip.offsetWidth
    const viewLeft = scroller.scrollLeft
    const viewRight = viewLeft + scroller.clientWidth
    if (chipLeft >= viewLeft + margin && chipRight <= viewRight - margin) return
    const target = chipLeft - (scroller.clientWidth - chip.offsetWidth) / 2
    scroller.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }, [activeKey, categories.length])

  const registerChip = (key: string) => (el: HTMLButtonElement | null) => {
    if (el) chipRefs.current.set(key, el)
    else chipRefs.current.delete(key)
  }

  const handleSelect = (id: number | null) => {
    triggerHaptic('light')
    onSelect(id)
  }

  return (
    <div
      ref={scrollerRef}
      role="group"
      aria-label="Lọc theo danh mục"
      // Edge fade is a mask, not a gradient, so the page wallpaper shows through
      className={cn(
        'relative flex items-start gap-1 overflow-x-auto px-3 py-1 scrollbar-hide touch-pan-x [mask-image:linear-gradient(to_right,transparent,#000_12px,#000_calc(100%-24px),transparent)]',
        className,
      )}
      style={{ WebkitOverflowScrolling: 'touch', overscrollBehaviorX: 'contain' }}
    >
      <Chip
        chipRef={registerChip('all')}
        isActive={selectedId == null}
        onClick={() => handleSelect(null)}
        label="Tất cả"
      />
      {categories.map((cat) => {
        const isActive = selectedId === cat.id
        return (
          <Chip
            key={cat.id}
            chipRef={registerChip(String(cat.id))}
            isActive={isActive}
            onClick={() => handleSelect(isActive ? null : cat.id!)}
            category={cat}
            label={cat.name}
          />
        )
      })}
    </div>
  )
}

function Chip({
  chipRef,
  isActive,
  onClick,
  category,
  label,
}: {
  chipRef: (el: HTMLButtonElement | null) => void
  isActive: boolean
  onClick: () => void
  /** Omitted for "Tất cả" */
  category?: BudgetCategory
  label: string
}) {
  const color = category?.color ?? 'var(--color-accent)'
  // Dark ink reads on every category color, in both themes
  const ink = isActive ? '#0A0F1E' : inkColor(category?.color ?? '')

  return (
    <button
      ref={chipRef}
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      className="flex w-[62px] shrink-0 flex-col items-center gap-1.5 py-1 transition-transform active:scale-95"
      // pan-x (not 'manipulation'): buttons cover the whole row, so their
      // touch-action must match the scroller's or vertical swipes starting
      // on a chip scroll the page instead of being ignored
      style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'pan-x' }}
    >
      <span
        className={cn(
          'flex size-11 items-center justify-center rounded-full transition-[background-color,box-shadow] duration-200',
          !category && (isActive ? 'text-white' : 'text-accent-dark'),
        )}
        style={{
          // Tint over the card color: opaque, so the wallpaper stays behind it
          background: isActive ? color : `linear-gradient(${tint(color, 14)} 0 0), var(--color-card)`,
          boxShadow: isActive ? `0 0 0 2px var(--color-bg), 0 0 0 4px ${color}` : 'inset 0 0 0 1px var(--color-border)',
        }}
      >
        {category ? <CategoryIcon icon={category.icon} size={19} color={ink} /> : <LayoutGrid size={19} aria-hidden />}
      </span>
      <span
        className={cn(
          'line-clamp-2 w-full text-center text-[11px] leading-[1.2]',
          isActive ? 'font-extrabold text-text' : 'font-semibold text-text-muted',
        )}
      >
        {label}
      </span>
    </button>
  )
}
