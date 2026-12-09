import { ArrowLeft } from 'lucide-react'
import { triggerHaptic } from '@/lib/haptic'

/** Soft square back tile with a circled arrow (soft-UI reference design). */
export function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      aria-label="Quay lại"
      onClick={() => {
        triggerHaptic('light')
        onBack()
      }}
      className="soft-tile flex size-11 shrink-0 items-center justify-center rounded-[14px] transition-transform duration-150 active:scale-[0.92]"
    >
      <span className="flex size-6 items-center justify-center rounded-full bg-accent/15 text-accent-dark">
        <ArrowLeft size={14} strokeWidth={2.75} aria-hidden />
      </span>
    </button>
  )
}
