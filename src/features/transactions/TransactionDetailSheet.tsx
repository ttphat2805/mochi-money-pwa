import { useState, useEffect } from 'react'
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  Loader2,
  PencilLine,
  Trash2,
  Wallet,
  XIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CategoryGrid } from '@/features/quick-add/CategoryGrid'
import { DatePickerSheet } from '@/features/quick-add/DatePickerSheet'
import { CategoryIcon } from '@/components/CategoryIcon'
import { Switch } from '@/components/ui/switch'
import { formatDateLabel } from '@/hooks/useDatePicker'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import { db } from '@/lib/db'
import { closeButtonClass, cn, formatVND, inkColor, tint } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import { PAYMENT_METHODS } from '@/lib/constants'
import type { Transaction, PaymentMethod } from '@/types'
import { softDeleteWithUndo } from './softDeleteWithUndo'

// ── Props ─────────────────────────────────────────────────────

interface TransactionDetailSheetProps {
  open: boolean
  transaction: Transaction | null
  onClose: () => void
  onUpdated?: () => void
  onDeleted?: () => void
}

// ── Helpers ───────────────────────────────────────────────────

/** "13:38 · 20/11" — when the transaction was recorded */
function formatCreatedAt(iso: string): string | null {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

/** Small tinted tile in front of each detail row */
function RowIcon({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-card text-text-muted',
        className,
      )}
      aria-hidden
    >
      {children}
    </span>
  )
}

// ── Main component ────────────────────────────────────────────

export function TransactionDetailSheet({
  open,
  transaction,
  onClose,
  onUpdated,
  onDeleted,
}: TransactionDetailSheetProps) {

  // Keep rendering the last transaction while the sheet animates closed —
  // parents clear `transaction` and `open` together. (State adjusted during
  // render, per React docs, rather than synced in an effect.)
  const [lastTx, setLastTx] = useState<Transaction | null>(transaction)
  if (transaction && transaction !== lastTx) setLastTx(transaction)
  const tx = transaction ?? lastTx

  // Edit state
  const [amount, setAmount] = useState(0)
  const [amountDisplay, setAmountDisplay] = useState('')
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [date, setDate] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | undefined>(undefined)
  const [isNote, setIsNote] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const [initialCategoryId, setInitialCategoryId] = useState<number | null>(null)
  const { inset: keyboardInset, viewportHeight } = useKeyboardInset(open)

  // Capture the starting category when the sheet opens to prevent list jumping during selection
  useEffect(() => {
    if (open && transaction && initialCategoryId === null) {
      setInitialCategoryId(transaction.categoryId)
    } else if (!open) {
      setInitialCategoryId(null)
    }
  }, [open, transaction, initialCategoryId])

  const categories = useLiveQuery(() => db.categories.orderBy('sortOrder').toArray()) ?? []

  // Reset when transaction changes / sheet opens
  useEffect(() => {
    if (!transaction) return
    setAmount(transaction.amount)
    setAmountDisplay(formatVND(transaction.amount))
    setCategoryId(transaction.categoryId)
    setNote(transaction.note ?? '')
    setDate(transaction.date)
    setPaymentMethod(transaction.paymentMethod)
    setIsNote(transaction.isNote ?? false)
    setCategoryOpen(false)
  }, [transaction, open])

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '')
    const num = parseInt(digits || '0', 10)
    setAmount(num)
    setAmountDisplay(num === 0 ? '' : formatVND(num))
  }

  // Only enable Save when something actually changed
  const isDirty =
    !!tx &&
    (amount !== tx.amount ||
      categoryId !== tx.categoryId ||
      note.trim() !== (tx.note ?? '') ||
      date !== tx.date ||
      paymentMethod !== tx.paymentMethod ||
      isNote !== (tx.isNote ?? false))
  // While there are unsaved edits, block drag/outside/Escape dismissal and
  // ask before discarding instead
  const guardDismiss = open && isDirty && !saving
  const canSave = isDirty && amount > 0 && !!categoryId && !saving

  const category = categories.find((c) => c.id === categoryId)
  const categoryColor = category?.color ?? 'var(--color-accent)'
  const [dateTitle, dateSub] = date ? formatDateLabel(date).split(' · ') : ['', undefined]
  const createdLabel = tx?.createdAt ? formatCreatedAt(tx.createdAt) : null

  const handleSave = async () => {
    if (!tx?.id || !canSave) return
    setSaving(true)
    try {
      await db.transactions.update(tx.id, {
        amount,
        categoryId,
        note: note.trim() || undefined,
        date,
        paymentMethod,
        isNote: isNote || undefined,
      })
      toast.success('Đã cập nhật giao dịch')
      onClose()
      onUpdated?.()
    } catch (err) {
      console.error('TransactionDetailSheet: save failed', err)
      toast.error('Không thể lưu thay đổi. Vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!tx?.id) return
    const ok = await softDeleteWithUndo({ id: tx.id, amount: tx.amount }, onUpdated)
    setDeleteConfirmOpen(false)
    if (!ok) return
    onClose()
    onDeleted?.()
  }

  const handleClose = () => {
    if (guardDismiss) {
      setDiscardConfirmOpen(true)
      return
    }
    onClose()
  }

  const handleDiscard = () => {
    setDiscardConfirmOpen(false)
    onClose()
  }

  const nestedOpen = datePickerOpen || deleteConfirmOpen || discardConfirmOpen

  if (!tx) return null

  return (
    <>
      {/* repositionInputs off: vaul's keyboard handling leaves the drawer
          shrunk on iOS (see useKeyboardInset) */}
      <Sheet
        open={open}
        onOpenChange={(v) => !v && handleClose()}
        repositionInputs={false}
        // Not dismissible while dirty: vaul ignores close requests and drag,
        // so the drawer can't animate away before the user confirms
        dismissible={!guardDismiss}
      >
        <SheetContent
          onPointerDownOutside={(e) => {
            if (nestedOpen) e.preventDefault()
            else if (guardDismiss) setDiscardConfirmOpen(true)
          }}
          onInteractOutside={(e) => {
            if (nestedOpen) e.preventDefault()
          }}
          onFocusOutside={(e) => {
            if (nestedOpen) e.preventDefault()
          }}
          onEscapeKeyDown={() => {
            if (guardDismiss && !nestedOpen) setDiscardConfirmOpen(true)
          }}
          side="bottom"
          showCloseButton={!guardDismiss}
          className="rounded-t-3xl bg-card p-0"
          style={
            keyboardInset > 0
              ? // Keyboard open: sit right above it so the Save bar stays reachable
                { bottom: keyboardInset, maxHeight: viewportHeight - 12 }
              : { maxHeight: '92dvh' }
          }
        >
          <SheetTitle className="sr-only">Chi tiết giao dịch</SheetTitle>
          <SheetDescription className="sr-only">Xem và chỉnh sửa giao dịch</SheetDescription>

          {/* Dirty: Drawer.Close would be ignored (not dismissible), so use
              our own X that asks before discarding */}
          {guardDismiss && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light')
                setDiscardConfirmOpen(true)
              }}
              className={cn(closeButtonClass, 'absolute top-4 right-4 size-8 z-50')}
              aria-label="Đóng"
            >
              <XIcon size={14} strokeWidth={2.5} />
            </button>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            <div className="flex flex-col gap-4 px-5 pt-3 pb-4">
              {/* ── Hero: category + amount ── */}
              <div className="flex flex-col items-center pt-1 text-center">
                <p className="text-[13px] font-semibold text-text-muted">Sửa giao dịch</p>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light')
                    setCategoryOpen((v) => !v)
                  }}
                  aria-expanded={categoryOpen}
                  aria-label={`Danh mục: ${category?.name ?? 'chưa chọn'}. Chạm để đổi`}
                  className="mt-3 flex size-14 items-center justify-center rounded-[20px] transition-transform active:scale-95"
                  style={{ backgroundColor: tint(categoryColor, 16) }}
                >
                  <CategoryIcon icon={category?.icon} size={26} color={inkColor(categoryColor)} />
                </button>

                {/* Amount — mono digits, so `ch` sizes the field to its text. No
                    `type`: index.css forces 16px on input[type=text] (iOS zoom
                    guard), and at 38px iOS doesn't zoom anyway. */}
                <label className="mt-2 flex items-baseline justify-center gap-1">
                  <span className="sr-only">Số tiền</span>
                  <input
                    inputMode="numeric"
                    enterKeyHint="done"
                    value={amountDisplay}
                    onChange={handleAmountChange}
                    onFocus={(e) => e.currentTarget.select()}
                    placeholder="0"
                    style={{ width: `${Math.max(amountDisplay.length, 1) + 0.5}ch` }}
                    className={cn(
                      'max-w-[78vw] bg-transparent text-center font-mono text-[38px] font-black leading-tight tracking-tight outline-none placeholder:text-text-hint',
                      isNote ? 'text-note' : 'text-text',
                    )}
                  />
                  <span className="text-[18px] font-bold text-text-muted">đ</span>
                </label>
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[12px] text-text-muted">
                  {isNote && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-note/10 px-2 py-0.5 font-bold text-note">
                      <BookOpen size={11} aria-hidden />
                      Ghi chú
                    </span>
                  )}
                  {createdLabel && <span>Ghi lúc {createdLabel}</span>}
                </div>
              </div>

              {/* ── Category ── */}
              <section className="rounded-[20px] bg-fill">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light')
                    setCategoryOpen((v) => !v)
                  }}
                  aria-expanded={categoryOpen}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left"
                >
                  <RowIcon>
                    <LayoutGrid size={16} />
                  </RowIcon>
                  <span className="flex-1 text-[14px] font-semibold text-text">Danh mục</span>
                  <span
                    className="inline-flex max-w-[50%] items-center gap-1.5 truncate rounded-full px-2.5 py-1 text-[13px] font-bold"
                    style={{ backgroundColor: tint(categoryColor, 14), color: inkColor(categoryColor) }}
                  >
                    <CategoryIcon icon={category?.icon} size={14} color={inkColor(categoryColor)} />
                    <span className="truncate">{category?.name ?? 'Chọn'}</span>
                  </span>
                  <ChevronDown
                    size={18}
                    className={cn('shrink-0 text-text-hint transition-transform', categoryOpen && 'rotate-180')}
                    aria-hidden
                  />
                </button>
                {categoryOpen && (
                  <div className="px-2 pb-2">
                    <CategoryGrid
                      compact
                      categories={[...categories].sort((a, b) => {
                        if (a.id === initialCategoryId) return -1
                        if (b.id === initialCategoryId) return 1
                        return 0
                      })}
                      selectedId={categoryId}
                      onSelect={(id) => {
                        triggerHaptic('light')
                        setCategoryId(id)
                        setCategoryOpen(false)
                      }}
                    />
                  </div>
                )}
              </section>

              {/* ── Details ── */}
              <section className="divide-y divide-border rounded-[20px] bg-fill">
                {/* Note */}
                <label className="flex items-center gap-3 px-4 py-2">
                  <RowIcon>
                    <PencilLine size={16} />
                  </RowIcon>
                  <span className="sr-only">Ghi chú</span>
                  <input
                    type="text"
                    enterKeyHint="done"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    onFocus={(e) => {
                      // Scroll the field into view after the keyboard opens (~300ms)
                      const el = e.currentTarget as HTMLInputElement & {
                        scrollIntoViewIfNeeded?: (alignCenter: boolean) => void
                      }
                      setTimeout(() => {
                        if (el.scrollIntoViewIfNeeded) el.scrollIntoViewIfNeeded(true)
                        else el.scrollIntoView({ block: 'center', behavior: 'smooth' })
                      }, 320)
                    }}
                    placeholder="Thêm ghi chú…"
                    className="h-10 min-w-0 flex-1 bg-transparent text-[14px] text-text outline-none placeholder:text-text-hint"
                  />
                  {note && (
                    <button
                      type="button"
                      onClick={() => setNote('')}
                      aria-label="Xoá ghi chú"
                      className="!min-h-0 -mr-1 flex size-8 shrink-0 items-center justify-center rounded-full text-text-hint active:bg-fill-strong"
                    >
                      <XIcon size={14} />
                    </button>
                  )}
                </label>

                {/* Date — the picker has Today / Yesterday shortcuts */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light')
                    setDatePickerOpen(true)
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left"
                >
                  <RowIcon>
                    <CalendarDays size={16} />
                  </RowIcon>
                  <span className="flex-1 text-[14px] font-semibold text-text">Ngày</span>
                  <span className="text-[14px] font-semibold text-accent-dark">{dateTitle}</span>
                  {dateSub && <span className="text-[12px] text-text-muted">{dateSub}</span>}
                  <ChevronRight size={18} className="shrink-0 text-text-hint" aria-hidden />
                </button>

                {/* Payment method — tap again to clear */}
                <div className="px-4 py-3">
                  <div className="mb-2.5 flex items-center gap-3">
                    <RowIcon>
                      <Wallet size={16} />
                    </RowIcon>
                    <span className="flex-1 text-[14px] font-semibold text-text">Thanh toán</span>
                    <span className="text-[12px] text-text-hint">Tuỳ chọn</span>
                  </div>
                  <div className="flex gap-1.5">
                    {PAYMENT_METHODS.map((m) => {
                      const selected = paymentMethod === m.value
                      return (
                        <button
                          key={m.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            triggerHaptic('light')
                            setPaymentMethod(selected ? undefined : (m.value as PaymentMethod))
                          }}
                          className={cn(
                            '!min-h-10 flex-auto whitespace-nowrap rounded-xl px-2.5 text-[13px] font-semibold transition-colors',
                            selected
                              ? 'bg-accent text-on-accent shadow-sm'
                              : 'bg-card text-text-muted active:bg-fill-strong',
                          )}
                        >
                          {m.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Note-only toggle */}
                <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
                  <RowIcon className={isNote ? 'bg-note/15 text-note' : undefined}>
                    <BookOpen size={16} />
                  </RowIcon>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold text-text">Chỉ ghi chú</span>
                    <span className="block text-[12px] text-text-muted">Lưu lịch sử, không tính vào chi tiêu</span>
                  </span>
                  <Switch
                    checked={isNote}
                    onCheckedChange={(v) => {
                      triggerHaptic('light')
                      setIsNote(v)
                    }}
                    aria-label="Chỉ ghi chú, không tính vào chi tiêu"
                    className="data-[state=checked]:!bg-note-solid"
                  />
                </label>
              </section>
            </div>
          </div>

          {/* Actions — pinned below the scroll area so Save is always one tap away */}
          <div
            className={cn(
              'flex shrink-0 items-center gap-3 border-t border-border bg-card px-5 pt-3',
              keyboardInset > 0 ? 'pb-3' : 'pb-[calc(12px+env(safe-area-inset-bottom))]',
            )}
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium')
                setDeleteConfirmOpen(true)
              }}
              aria-label="Xoá giao dịch"
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger transition-transform active:scale-95"
            >
              <Trash2 size={18} />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium')
                handleSave()
              }}
              disabled={!canSave}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-accent text-[15px] font-bold text-on-accent shadow-lg shadow-accent/25 transition-all active:scale-[0.98] disabled:opacity-40 disabled:shadow-none"
            >
              {saving ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden />
                  <span>Đang lưu…</span>
                </>
              ) : isDirty ? (
                <>
                  <Check size={18} strokeWidth={2.5} aria-hidden />
                  <span>Lưu thay đổi</span>
                </>
              ) : (
                <span>Chưa có thay đổi</span>
              )}
            </button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Date picker — separate overlay, avoids Radix nesting issue */}
      <DatePickerSheet
        open={datePickerOpen}
        onClose={() => setDatePickerOpen(false)}
        onConfirm={(d) => {
          setDate(d)
          // Delay closing to prevent Radix from interpreting the late click as an outside interaction
          setTimeout(() => setDatePickerOpen(false), 50)
        }}
        initialDate={date}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDelete}
        variant="delete"
        title="Xoá giao dịch này?"
        description="Thao tác này không thể hoàn tác sau 5 giây."
        confirmLabel="Xoá"
      />

      {/* Discard unsaved edits confirm */}
      <ConfirmDialog
        open={discardConfirmOpen}
        onClose={() => setDiscardConfirmOpen(false)}
        onConfirm={handleDiscard}
        variant="warning"
        title="Bỏ thay đổi chưa lưu?"
        description="Các chỉnh sửa của bạn sẽ không được lưu."
        confirmLabel="Bỏ thay đổi"
        cancelLabel="Tiếp tục sửa"
      />
    </>
  )
}
