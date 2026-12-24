import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarDays, Check } from 'lucide-react'
import { DatePickerSheet } from '@/features/quick-add/DatePickerSheet'
import { formatShort, formatVND, getTodayString, parseVNDInput } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import { formatDebtDate } from '@/lib/debt'
import { ActionButton } from './ActionButton'

interface PayActionsProps {
  /** Most that can be paid */
  remaining: number
  color: string
  /** Earliest payment date, 'YYYY-MM-DD' */
  minDate: string
  onPay: (amount: number, date: string) => Promise<void>
  onPayAll: () => void
  /** The date picker renders outside a drawer; lets the parent block dismiss */
  onPickerOpenChange?: (open: boolean) => void
}

/** "Trả 1 phần" (opens the amount form) + "Trả hết". Used for one debt and for a person. */
export function PayActions({ remaining, color, minDate, onPay, onPayAll, onPickerOpenChange }: PayActionsProps) {
  const [payOpen, setPayOpen] = useState(false)
  return (
    <>
      <AnimatePresence initial={false}>
        {payOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
            className="overflow-hidden"
          >
            <PaymentForm
              remaining={remaining}
              color={color}
              minDate={minDate}
              onPickerOpenChange={onPickerOpenChange}
              onCancel={() => setPayOpen(false)}
              onSubmit={async (amount, date) => {
                triggerHaptic('success')
                await onPay(amount, date)
                setPayOpen(false)
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
      {!payOpen && (
        <div className="grid grid-cols-2 gap-2">
          <ActionButton
            onClick={() => {
              triggerHaptic('light')
              setPayOpen(true)
            }}
            variant="soft"
            color={color}
          >
            Trả 1 phần
          </ActionButton>
          <ActionButton onClick={onPayAll} variant="solid" color={color} icon={<Check size={17} strokeWidth={3} />}>
            Trả hết
          </ActionButton>
        </div>
      )}
    </>
  )
}

function PaymentForm({
  remaining,
  color,
  minDate,
  onPickerOpenChange,
  onSubmit,
  onCancel,
}: {
  remaining: number
  color: string
  minDate: string
  onPickerOpenChange?: (open: boolean) => void
  onSubmit: (amount: number, date: string) => Promise<void>
  onCancel: () => void
}) {
  const [value, setValue] = useState('')
  const [date, setDate] = useState(getTodayString)
  const [pickerOpen, setPickerOpenState] = useState(false)
  const [saving, setSaving] = useState(false)
  const setPickerOpen = (o: boolean) => {
    setPickerOpenState(o)
    onPickerOpenChange?.(o)
  }
  // Never leave the parent's dismiss guard stuck if this form unmounts mid-pick
  useEffect(() => () => onPickerOpenChange?.(false), [onPickerOpenChange])
  const amount = Math.min(parseVNDInput(value), remaining)
  const half = Math.round(remaining / 2 / 1000) * 1000

  const chips = [
    half > 0 && half < remaining && { label: `Một nửa · ${formatShort(half)}`, v: half },
    { label: `Hết · ${formatShort(remaining)}`, v: remaining },
  ].filter(Boolean) as { label: string; v: number }[]

  const submit = async () => {
    if (amount <= 0 || saving) return
    setSaving(true)
    try {
      await onSubmit(amount, date)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mb-2 rounded-2xl border border-border bg-card p-3">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-bold text-text-muted">Trả bao nhiêu?</p>
        <button type="button" onClick={onCancel} className="!min-h-0 text-[12px] font-semibold text-text-hint">
          Huỷ
        </button>
      </div>
      <div className="relative mt-2">
        <input
          type="text"
          enterKeyHint="done"
          autoComplete="off"
          inputMode="numeric"
          autoFocus
          value={value}
          onChange={(e) => {
            const n = parseVNDInput(e.target.value)
            setValue(n > 0 ? formatVND(Math.min(n, remaining)) : '')
          }}
          onKeyDown={(e) => e.key === 'Enter' && void submit()}
          placeholder="0"
          className="font-num w-full rounded-xl border border-border bg-surface px-4 py-3 pr-9 text-[18px] font-bold text-text outline-none focus:border-border2"
        />
        <span className="absolute top-1/2 right-4 -translate-y-1/2 text-text-hint">đ</span>
      </div>
      <div className="-mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3 scrollbar-hide">
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="!min-h-0 flex h-8 shrink-0 items-center gap-1 rounded-full border border-border bg-surface px-3 text-[12px] font-semibold text-text active:bg-surface2"
        >
          <CalendarDays size={13} />
          {date === getTodayString() ? 'Hôm nay' : formatDebtDate(date)}
        </button>
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => {
              triggerHaptic('light')
              setValue(formatVND(c.v))
            }}
            className="!min-h-0 h-8 shrink-0 rounded-full border border-border bg-surface px-3 text-[12px] font-semibold text-text-muted active:bg-surface2"
          >
            {c.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={amount <= 0 || saving}
        onClick={() => void submit()}
        className="mt-3 flex h-11 w-full items-center justify-center rounded-xl text-[14px] font-black transition-opacity disabled:opacity-35"
        style={{ background: color, color: 'var(--color-bg)' }}
      >
        {amount > 0 ? `Ghi nhận ${formatVND(amount)}đ` : 'Nhập số tiền'}
      </button>
      <DatePickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        initialDate={date}
        minDate={minDate}
        label="Ngày trả"
        onConfirm={(d) => {
          setDate(d)
          setTimeout(() => setPickerOpen(false), 50)
        }}
      />
    </div>
  )
}
