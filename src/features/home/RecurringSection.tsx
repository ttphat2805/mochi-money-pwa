import { useState } from 'react'
import { AlarmClock } from 'lucide-react'
import { CloseButton } from '@/components/CloseButton'
import { formatShort } from '@/lib/utils'
import { RecurringRow } from './RecurringRow'
import type { RecurringItem } from '@/hooks/useHomeData'

interface RecurringSectionProps {
  items: RecurringItem[]
  onToggle: (item: RecurringItem) => void
  hasAnyRecurring: boolean
  onSettingsTap: () => void
}

// ── Empty-state prompt dismissal (persisted; recurring stays reachable from Settings)
const PROMPT_DISMISS_KEY = 'recurring-prompt-dismissed'

function readPromptDismissed(): boolean {
  try {
    return localStorage.getItem(PROMPT_DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

export function RecurringSection({ items, onToggle, hasAnyRecurring, onSettingsTap }: RecurringSectionProps) {
  const [promptDismissed, setPromptDismissed] = useState(readPromptDismissed)

  if (items.length === 0 && hasAnyRecurring) return null

  if (!hasAnyRecurring) {
    if (promptDismissed) return null

    const dismissPrompt = () => {
      setPromptDismissed(true)
      try {
        localStorage.setItem(PROMPT_DISMISS_KEY, '1')
      } catch {
        // Storage full / private mode — dismissal still applies for this session
      }
    }

    return (
      <div className="px-4">
        <div className="glass rounded-[24px] p-2 pr-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onSettingsTap}
            className="flex-1 min-w-0 p-2 text-left flex items-center gap-3 rounded-[18px] active:scale-[0.98] transition-transform"
          >
            <div className="size-11 shrink-0 bg-accent/15 rounded-[14px] flex items-center justify-center">
              <AlarmClock size={20} className="text-accent-dark" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-bold text-text">Thêm khoản lặp lại</p>
              <p className="text-[12px] text-text-muted font-medium">Để app tự nhắc mỗi sáng</p>
            </div>
          </button>
          <CloseButton label="Ẩn gợi ý khoản lặp lại" onClick={dismissPrompt} />
        </div>
      </div>
    )
  }

  const doneCount = items.filter((i) => i.isDone).length
  const doneTotal = items
    .filter((i) => i.isDone)
    .reduce((s, i) => s + i.template.amount, 0)

  return (
    <div className="px-4">
      <div className="flex items-center justify-between mb-3">
        <p className="section-title">Hôm nay cần xác nhận</p>
        {items.length > 0 && (
          <p className="text-[11px] font-num text-text-muted px-2 h-6 flex items-center rounded-full bg-fill">
            {doneCount}/{items.length}
            {doneTotal > 0 && (
              <>
                {' '}·{' '}
                <span className="text-success font-semibold">
                  −{formatShort(doneTotal)}
                </span>
              </>
            )}
          </p>
        )}
      </div>

      <div className="glass rounded-[24px] overflow-hidden">
        {items.map((item, i) => (
          <RecurringRow
            key={item.template.id}
            item={item}
            onToggle={() => onToggle(item)}
            isLast={i === items.length - 1}
          />
        ))}
      </div>
    </div>
  )
}
