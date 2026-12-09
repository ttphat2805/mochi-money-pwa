import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent } from 'react'
import { motion } from 'framer-motion'
import { ArrowDownLeft, ArrowUpRight, Banknote, CalendarDays, Package } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { AmountDisplay } from '@/features/quick-add/AmountDisplay'
import { Numpad } from '@/features/quick-add/Numpad'
import { DatePickerSheet } from '@/features/quick-add/DatePickerSheet'
import { cn, formatVND, getTodayString, parseVNDInput, tint } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import { isTextField, revealFieldInContainer } from '@/lib/focus'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import {
  DEBT_COLORS,
  addDays,
  cleanPersonName,
  formatDebtDate,
  normalizePersonName,
} from '@/lib/debt'
import { addDebt, updateDebt, type DebtInput } from '@/hooks/useDebts'
import type { Debt, DebtDirection, DebtKind } from '@/types'
import { PersonAvatar } from './DebtBits'

interface DebtFormSheetProps {
  open: boolean
  onClose: () => void
  /** Present → edit mode */
  editDebt?: Debt
  defaultDirection: DebtDirection
  /** Pre-filled person for a new debt (e.g. from the person page) */
  defaultPersonName?: string
  /** Known names, most recent first — for quick-pick chips */
  personNames: string[]
  /** Editing a debt that already has payments: money ↔ item would orphan them */
  lockKind?: boolean
}

const MAX_DIGITS = 11

const DUE_PRESETS: { label: string; days: number | null }[] = [
  { label: 'Không hạn', days: null },
  { label: '1 tuần', days: 7 },
  { label: '2 tuần', days: 14 },
  { label: '1 tháng', days: 30 },
]

const LABEL_CLASS = 'text-text-hint text-[10px] font-bold uppercase tracking-[1.2px]'
const INPUT_CLASS =
  'w-full rounded-xl border border-border bg-surface px-4 py-3 text-[14px] text-text outline-none transition-colors placeholder:text-text-hint focus:border-border2'

export function DebtFormSheet({
  open,
  onClose,
  editDebt,
  defaultDirection,
  defaultPersonName,
  personNames,
  lockKind = false,
}: DebtFormSheetProps) {
  const [direction, setDirection] = useState<DebtDirection>(defaultDirection)
  const [kind, setKind] = useState<DebtKind>('money')
  const [personName, setPersonName] = useState('')
  const [title, setTitle] = useState('')
  const [rawDigits, setRawDigits] = useState('0')
  const [itemValue, setItemValue] = useState('')
  const [date, setDate] = useState(getTodayString)
  const [dueDate, setDueDate] = useState<string | undefined>()
  const [note, setNote] = useState('')
  const [picker, setPicker] = useState<'date' | 'due' | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const isEdit = !!editDebt
  const color = DEBT_COLORS[direction]
  const { inset: keyboardInset, viewportHeight } = useKeyboardInset(open)
  const keyboardOpen = keyboardInset > 0
  const scrollRef = useRef<HTMLDivElement>(null)
  const revealCleanup = useRef<(() => void) | null>(null)
  useEffect(() => () => revealCleanup.current?.(), [])

  // Keep the field being typed in visible above the keyboard
  const handleFieldFocus = (e: FocusEvent) => {
    if (!isTextField(e.target) || !scrollRef.current) return
    revealCleanup.current?.()
    revealCleanup.current = revealFieldInContainer(e.target, scrollRef.current)
  }

  // Reset every time the sheet opens
  useEffect(() => {
    if (!open) return
    const d = editDebt
    setDirection(d?.direction ?? defaultDirection)
    setKind(d?.kind ?? 'money')
    setPersonName(d?.personName ?? defaultPersonName ?? '')
    setTitle(d?.title ?? '')
    setRawDigits(d?.kind === 'money' ? String(d.amount) : '0')
    setItemValue(d?.kind === 'item' && d.amount > 0 ? formatVND(d.amount) : '')
    setDate(d?.date ?? getTodayString())
    setDueDate(d?.dueDate)
    setNote(d?.note ?? '')
    setPicker(null)
  }, [open, editDebt, defaultDirection, defaultPersonName])

  const amount = parseInt(rawDigits, 10) || 0
  const appendDigit = useCallback((n: number) => {
    setRawDigits((prev) => {
      if (prev === '0') return String(n)
      return prev.length >= MAX_DIGITS ? prev : prev + n
    })
  }, [])
  const deleteDigit = useCallback(() => setRawDigits((p) => (p.length <= 1 ? '0' : p.slice(0, -1))), [])
  const addShortcut = useCallback(
    (n: number) => setRawDigits((p) => String(Math.min((parseInt(p, 10) || 0) + n, 10 ** MAX_DIGITS - 1))),
    [],
  )

  const cleanName = cleanPersonName(personName)
  const canSave =
    cleanName.length > 0 && (kind === 'money' ? amount > 0 : title.trim().length > 0) && !isSaving

  // Chips: known names matching what's typed (hide an exact match)
  const nameChips = useMemo(() => {
    const q = normalizePersonName(personName)
    return personNames
      .filter((n) => {
        const k = normalizePersonName(n)
        return k !== q && (q === '' || k.includes(q))
      })
      .slice(0, 8)
  }, [personName, personNames])

  const handleSave = async () => {
    if (!canSave) return
    setIsSaving(true)
    const input: DebtInput = {
      direction,
      kind,
      personName: cleanName,
      title: title.trim() || undefined,
      amount: kind === 'money' ? amount : parseVNDInput(itemValue),
      date,
      dueDate: dueDate && dueDate >= date ? dueDate : undefined,
      note: note.trim() || undefined,
    }
    try {
      if (editDebt?.id != null) await updateDebt(editDebt.id, input)
      else await addDebt(input)
      triggerHaptic('success')
      onClose()
    } catch {
      // toast already shown by the mutation
    } finally {
      setIsSaving(false)
    }
  }

  const activePreset = DUE_PRESETS.find((p) =>
    p.days === null ? !dueDate : dueDate === addDays(date, p.days),
  )

  return (
    <>
      {/* The date picker lives outside the drawer: taps on it look like
          "outside" taps to vaul, so ignore dismiss while it is open.
          repositionInputs off: vaul's keyboard handling leaves the drawer
          shrunk on iOS (see useKeyboardInset) */}
      <Sheet
        open={open}
        onOpenChange={(o) => !o && picker === null && onClose()}
        repositionInputs={false}
      >
        <SheetContent
          side="bottom"
          showCloseButton
          className="flex flex-col overflow-hidden rounded-t-2xl bg-bg p-0"
          style={
            keyboardOpen
              ? // Keyboard open: sit right above it, scroll inside the visible area
                { bottom: keyboardInset, maxHeight: viewportHeight - 12 }
              : { maxHeight: '95dvh' }
          }
        >
          <SheetTitle className="px-4 pt-3 pb-3 text-[17px] font-bold text-text">
            {isEdit ? 'Sửa khoản nợ' : 'Ghi sổ nợ'}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Ghi lại khoản cho mượn hoặc đi mượn, tách riêng khỏi chi tiêu hằng ngày
          </SheetDescription>

          <div
            ref={scrollRef}
            onFocus={handleFieldFocus}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            <div className="flex flex-col gap-4 px-4 pb-4">
              {/* Direction */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface p-1">
                {(['lend', 'borrow'] as const).map((dir) => {
                  const active = direction === dir
                  const c = DEBT_COLORS[dir]
                  const Icon = dir === 'lend' ? ArrowUpRight : ArrowDownLeft
                  return (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light')
                        setDirection(dir)
                      }}
                      className="relative flex h-11 items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold transition-colors"
                      style={{ color: active ? c : 'var(--color-text-muted)' }}
                      aria-pressed={active}
                    >
                      {active && (
                        <motion.span
                          layoutId="debt-dir-pill"
                          className="absolute inset-0 rounded-xl"
                          style={{ background: tint(c, 14), boxShadow: `inset 0 0 0 1.5px ${tint(c, 40)}` }}
                          transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }}
                        />
                      )}
                      <Icon size={16} strokeWidth={2.5} className="relative" />
                      <span className="relative">{dir === 'lend' ? 'Mình cho mượn' : 'Mình đi mượn'}</span>
                    </button>
                  )
                })}
              </div>

              {/* Kind */}
              <div className="flex gap-2">
                {(
                  [
                    { k: 'money', label: 'Tiền', Icon: Banknote },
                    { k: 'item', label: 'Đồ vật', Icon: Package },
                  ] as const
                ).map(({ k, label, Icon }) => {
                  const active = kind === k
                  const disabled = lockKind && !active
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        triggerHaptic('light')
                        setKind(k)
                      }}
                      aria-pressed={active}
                      className={cn(
                        '!min-h-0 flex h-9 items-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold transition-all disabled:opacity-35',
                        active ? 'border-transparent text-bg' : 'border-border bg-card text-text-muted',
                      )}
                      style={active ? { background: color } : undefined}
                    >
                      <Icon size={15} strokeWidth={2.3} />
                      {label}
                    </button>
                  )
                })}
                {lockKind && (
                  <span className="self-center text-[11px] text-text-hint">Đã có lần trả, không đổi loại được</span>
                )}
              </div>

              {/* Amount (money) / item name (item) */}
              {kind === 'money' ? (
                <AmountDisplay
                  display={amount === 0 ? '0' : formatVND(amount)}
                  hasValue={amount > 0}
                  onClear={() => setRawDigits('0')}
                />
              ) : (
                <div className="flex flex-col gap-1.5">
                  <span className={LABEL_CLASS}>Món gì?</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Sạc MacBook, sách, áo mưa..."
                    maxLength={60}
                    className={INPUT_CLASS}
                  />
                </div>
              )}

              {/* Person */}
              <div className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>{direction === 'lend' ? 'Ai mượn?' : 'Mượn của ai?'}</span>
                <div className="relative">
                  {cleanName && (
                    <div className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2">
                      <PersonAvatar name={cleanName} size={28} />
                    </div>
                  )}
                  <input
                    type="text"
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    placeholder="Tên người"
                    maxLength={40}
                    autoComplete="off"
                    className={cn(INPUT_CLASS, cleanName && 'pl-12')}
                  />
                </div>
                {nameChips.length > 0 && (
                  <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pt-0.5 scrollbar-hide">
                    {nameChips.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light')
                          setPersonName(n)
                        }}
                        className="!min-h-0 flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card pr-3 pl-1 text-[12px] font-semibold text-text-muted active:bg-surface2"
                      >
                        <PersonAvatar name={n} size={22} />
                        {n}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Reason (money) / estimated value (item) */}
              {kind === 'money' ? (
                <div className="flex flex-col gap-1.5">
                  <span className={LABEL_CLASS}>Lý do (không bắt buộc)</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Tiền ăn Đà Lạt, ứng tiền nhà..."
                    maxLength={60}
                    className={INPUT_CLASS}
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <span className={LABEL_CLASS}>Giá trị ước tính (không bắt buộc)</span>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={itemValue}
                      onChange={(e) => {
                        const n = parseVNDInput(e.target.value)
                        setItemValue(n > 0 ? formatVND(Math.min(n, 10 ** MAX_DIGITS - 1)) : '')
                      }}
                      placeholder="0"
                      className={cn(INPUT_CLASS, 'font-num pr-9')}
                    />
                    <span className="absolute top-1/2 right-4 -translate-y-1/2 text-[14px] text-text-hint">đ</span>
                  </div>
                </div>
              )}

              {/* Dates */}
              <div className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Thời gian</span>
                <button
                  type="button"
                  onClick={() => setPicker('date')}
                  className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3 text-left active:bg-surface2"
                >
                  <span className="flex items-center gap-2 text-[13px] text-text-muted">
                    <CalendarDays size={16} /> Ngày {direction === 'lend' ? 'cho mượn' : 'mượn'}
                  </span>
                  <span className="text-[13px] font-bold text-text">
                    {date === getTodayString() ? 'Hôm nay' : formatDebtDate(date)}
                  </span>
                </button>

                <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pt-1 scrollbar-hide">
                  {DUE_PRESETS.map((p) => {
                    const active = activePreset === p
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light')
                          setDueDate(p.days === null ? undefined : addDays(date, p.days))
                        }}
                        className={cn(
                          '!min-h-0 h-8 shrink-0 rounded-full border px-3 text-[12px] font-semibold transition-colors',
                          active ? 'text-text' : 'border-border bg-card text-text-muted',
                        )}
                        style={active ? { background: tint(color, 16), borderColor: tint(color, 45) } : undefined}
                      >
                        {p.label}
                      </button>
                    )
                  })}
                  <button
                    type="button"
                    onClick={() => setPicker('due')}
                    className={cn(
                      '!min-h-0 h-8 shrink-0 rounded-full border px-3 text-[12px] font-semibold transition-colors',
                      dueDate && !activePreset ? 'text-text' : 'border-border bg-card text-text-muted',
                    )}
                    style={
                      dueDate && !activePreset
                        ? { background: tint(color, 16), borderColor: tint(color, 45) }
                        : undefined
                    }
                  >
                    {dueDate && !activePreset ? `Hạn ${formatDebtDate(dueDate)}` : 'Chọn ngày ›'}
                  </button>
                </div>
                {dueDate && (
                  <p className="text-[11px] text-text-hint">
                    Hạn trả: <span className="font-semibold text-text-muted">{formatDebtDate(dueDate)}</span>
                  </p>
                )}
              </div>

              {/* Note */}
              <div className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Ghi chú</span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi chú thêm..."
                  maxLength={120}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {/* Footer. While a text field has the keyboard, the numpad is hidden
              so the field stays visible; the keyboard's Done key brings it back. */}
          <div className={cn('shrink-0 border-t border-border/60 bg-bg px-4 pt-3', !keyboardOpen && 'pb-safe')}>
            {kind === 'money' && keyboardOpen ? (
              <p className="pb-3 text-center text-[12px] text-text-hint">
                Bấm <span className="font-semibold text-text-muted">Xong</span> trên bàn phím để nhập số tiền
              </p>
            ) : kind === 'money' ? (
              <div className="pb-3">
                <Numpad
                  onDigit={appendDigit}
                  onDelete={deleteDigit}
                  onShortcut={addShortcut}
                  onConfirm={handleSave}
                  canConfirm={canSave}
                  isSaving={isSaving}
                  confirmColor={color}
                />
              </div>
            ) : (
              <button
                type="button"
                disabled={!canSave}
                onClick={() => {
                  triggerHaptic('medium')
                  void handleSave()
                }}
                className="mb-3 flex h-[52px] w-full items-center justify-center rounded-2xl text-[15px] font-black text-bg transition-opacity disabled:opacity-35"
                style={{ background: canSave ? color : 'var(--color-surface2)' }}
              >
                {isSaving ? (
                  <div className="size-5 animate-spin rounded-full border-2 border-current/25 border-t-current" />
                ) : (
                  'Lưu ✓'
                )}
              </button>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <DatePickerSheet
        open={picker !== null}
        onClose={() => setPicker(null)}
        variant={picker === 'due' ? 'calendar' : 'past'}
        minDate={picker === 'due' ? date : undefined}
        label={picker === 'due' ? 'Hạn trả' : 'Ngày đã chọn'}
        initialDate={picker === 'due' ? dueDate ?? addDays(date, 7) : date}
        onConfirm={(d) => {
          if (picker === 'date') {
            setDate(d)
            if (dueDate && dueDate < d) setDueDate(undefined)
          } else {
            setDueDate(d < date ? date : d)
          }
          setTimeout(() => setPicker(null), 50)
        }}
      />
    </>
  )
}
