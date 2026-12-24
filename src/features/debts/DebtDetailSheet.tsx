import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheckBig,
  NotebookPen,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { formatShort, formatVND, tint } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import { isTextField, revealFieldInContainer } from '@/lib/focus'
import { keyboardSheetStyle, useKeyboardInset } from '@/hooks/useKeyboardInset'
import {
  DEBT_COLORS,
  DEBT_LABELS,
  formatDebtDate,
  getDebtSubject,
  getSettledDate,
} from '@/lib/debt'
import { addPayment, deletePayment, reopenDebt, settleDebt, type DebtView } from '@/hooks/useDebts'
import { ActionButton } from './ActionButton'
import { DueBadge, KindIcon, PersonAvatar } from './DebtBits'
import { PayActions } from './PayActions'

interface DebtDetailSheetProps {
  view: DebtView | null
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  /** Tap on the person header → their page. Omit when already on it. */
  onOpenPerson?: () => void
}

export function DebtDetailSheet({ view, onClose, onEdit, onDelete, onOpenPerson }: DebtDetailSheetProps) {
  // A nested date picker renders outside the drawer — block dismiss meanwhile
  const [nestedOpen, setNestedOpen] = useState(false)
  // Keep the last view while the close animation runs
  // (adjusting state during render, per React docs — no effect needed)
  const [shown, setShown] = useState<DebtView | null>(view)
  if (view && view !== shown) setShown(view)
  const keyboard = useKeyboardInset(!!view)

  return (
    // repositionInputs off: vaul's keyboard handling leaves the drawer
    // shrunk on iOS (see useKeyboardInset)
    <Sheet open={!!view} onOpenChange={(o) => !o && !nestedOpen && onClose()} repositionInputs={false}>
      <SheetContent
        side="bottom"
        showCloseButton
        className="flex flex-col overflow-hidden rounded-t-2xl bg-bg p-0"
        style={
          keyboardSheetStyle(keyboard) ?? { maxHeight: '92dvh' }
        }
      >
        {/* key resets local UI state (e.g. open pay form) when switching debts */}
        {shown && (
          <DetailBody
            key={shown.debt.id}
            view={shown}
            onEdit={onEdit}
            onDelete={onDelete}
            onOpenPerson={onOpenPerson}
            onNestedOpenChange={setNestedOpen}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function DetailBody({
  view,
  onEdit,
  onDelete,
  onOpenPerson,
  onNestedOpenChange,
}: {
  view: DebtView
  onEdit: () => void
  onDelete: () => void
  onOpenPerson?: () => void
  onNestedOpenChange: (open: boolean) => void
}) {
  const { debt, payments, paid, remaining, due } = view
  const color = DEBT_COLORS[debt.direction]
  const isMoney = debt.kind === 'money'
  const isSettled = !!debt.settledAt
  const paidPct = isMoney && debt.amount > 0 ? Math.min(100, (paid / debt.amount) * 100) : 0
  const scrollRef = useRef<HTMLDivElement>(null)
  const revealCleanup = useRef<(() => void) | null>(null)
  useEffect(() => () => revealCleanup.current?.(), [])

  // Keep the payment field visible above the keyboard
  const handleFieldFocus = (e: FocusEvent) => {
    if (!isTextField(e.target) || !scrollRef.current) return
    revealCleanup.current?.()
    revealCleanup.current = revealFieldInContainer(e.target, scrollRef.current)
  }

  return (
    <>
      <SheetTitle className="sr-only">
        {debt.personName} · {getDebtSubject(debt)}
      </SheetTitle>
      <SheetDescription className="sr-only">Chi tiết khoản nợ</SheetDescription>

      <div
        ref={scrollRef}
        onFocus={handleFieldFocus}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-safe"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {/* Header */}
        <button
          type="button"
          disabled={!onOpenPerson}
          onClick={() => {
            triggerHaptic('light')
            onOpenPerson?.()
          }}
          className="flex w-full items-center gap-3 px-4 pt-3 pr-14 text-left disabled:opacity-100"
        >
          <PersonAvatar name={debt.personName} size={44} />
          <div className="min-w-0">
            <p className="flex items-center gap-0.5 truncate text-[17px] font-bold text-text">
              {debt.personName}
              {onOpenPerson && <ChevronRight size={16} className="text-text-hint" />}
            </p>
            <span
              className="mt-0.5 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{ color, background: tint(color, 14) }}
            >
              {DEBT_LABELS[debt.direction].long}
            </span>
          </div>
        </button>

        {/* Hero */}
        <div className="mx-4 mt-4 rounded-[22px] border border-border p-4" style={{ background: `linear-gradient(160deg, ${tint(color, 12)}, transparent 70%), var(--color-card)` }}>
          {isMoney ? (
            <>
              <p className="text-[10px] font-bold uppercase tracking-[1.2px] text-text-muted">
                {isSettled ? 'Đã trả hết' : 'Còn lại'}
              </p>
              <p className="font-num mt-1 text-[34px] font-black leading-none tracking-tight" style={{ color: isSettled ? 'var(--color-text-muted)' : color }}>
                {formatVND(isSettled ? debt.amount : remaining)}
                <span className="ml-0.5 text-[16px] font-semibold opacity-70">đ</span>
              </p>
              {debt.title && <p className="mt-1.5 text-[13px] font-medium text-text-muted">{debt.title}</p>}
              {!isSettled && paid > 0 && (
                <div className="mt-3">
                  <div className="h-2 overflow-hidden rounded-full bg-fill-strong">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: color }}
                      initial={{ width: 0 }}
                      animate={{ width: `${paidPct}%` }}
                      transition={{ type: 'spring', bounce: 0, duration: 0.7 }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-text-hint">
                    Đã trả <span className="font-num font-bold text-text-muted">{formatVND(paid)}đ</span> / {formatVND(debt.amount)}đ
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center gap-3">
              <KindIcon kind="item" color={isSettled ? 'var(--color-text-muted)' : color} size={48} />
              <div className="min-w-0">
                <p className="truncate text-[20px] font-black text-text">{debt.title || 'Đồ vật'}</p>
                <p className="text-[12px] text-text-muted">
                  {isSettled ? 'Đã trả lại' : debt.direction === 'lend' ? 'Đang ở chỗ bạn ấy' : 'Đang ở chỗ mình'}
                  {debt.amount > 0 && ` · ~${formatShort(debt.amount)}đ`}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="mx-4 mt-3 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          <InfoRow icon={<CalendarDays size={15} />} label={debt.direction === 'lend' ? 'Ngày cho mượn' : 'Ngày mượn'}>
            {formatDebtDate(debt.date)}
          </InfoRow>
          {debt.dueDate && (
            <InfoRow icon={<CalendarDays size={15} />} label="Hạn trả">
              <span className="flex items-center gap-2">
                <DueBadge due={due} />
                {formatDebtDate(debt.dueDate)}
              </span>
            </InfoRow>
          )}
          {isSettled && debt.settledAt && (
            <InfoRow icon={<CircleCheckBig size={15} />} label="Xong ngày">
              {formatDebtDate(getSettledDate(debt))}
            </InfoRow>
          )}
          {debt.note && (
            <InfoRow icon={<NotebookPen size={15} />} label="Ghi chú">
              <span className="text-right">{debt.note}</span>
            </InfoRow>
          )}
        </div>

        {/* Primary actions */}
        <div className="mx-4 mt-4 flex flex-col gap-2">
          {isSettled ? (
            <ActionButton
              onClick={() => {
                triggerHaptic('light')
                void reopenDebt(debt)
              }}
              variant="ghost"
              icon={<RotateCcw size={17} />}
            >
              Mở lại khoản này
            </ActionButton>
          ) : isMoney ? (
            <PayActions
              remaining={remaining}
              color={color}
              minDate={debt.date}
              onPickerOpenChange={onNestedOpenChange}
              onPay={(amount, date) => addPayment(debt, amount, date)}
              onPayAll={() => {
                triggerHaptic('success')
                void settleDebt(debt)
              }}
            />
          ) : (
            <ActionButton
              onClick={() => {
                triggerHaptic('success')
                void settleDebt(debt)
              }}
              variant="solid"
              color={color}
              icon={<Check size={17} strokeWidth={3} />}
            >
              Đã trả đồ
            </ActionButton>
          )}
        </div>

        {/* Payment history */}
        {isMoney && payments.length > 0 && (
          <div className="mx-4 mt-5">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[1.2px] text-text-hint">Lịch sử trả</p>
            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {payments.map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="flex size-7 items-center justify-center rounded-full" style={{ background: tint(color, 14), color }}>
                    <Check size={14} strokeWidth={3} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-num text-[13px] font-bold text-text">{formatVND(p.amount)}đ</p>
                    <p className="text-[11px] text-text-hint">
                      {formatDebtDate(p.date)}
                      {p.note ? ` · ${p.note}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Xoá lần trả"
                    onClick={() => {
                      triggerHaptic('light')
                      if (p.id != null) void deletePayment(debt, p.id)
                    }}
                    className="!min-h-0 flex size-8 items-center justify-center rounded-full text-text-hint active:bg-surface2"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Secondary actions */}
        <div className="mx-4 mt-5 mb-6 grid grid-cols-2 gap-2">
          <ActionButton onClick={onEdit} variant="ghost" icon={<Pencil size={16} />}>
            Sửa
          </ActionButton>
          <ActionButton onClick={onDelete} variant="danger" icon={<Trash2 size={16} />}>
            Xoá
          </ActionButton>
        </div>
      </div>
    </>
  )
}

function InfoRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="text-text-hint">{icon}</span>
      <span className="text-[13px] text-text-muted">{label}</span>
      <span className="ml-auto min-w-0 text-[13px] font-semibold text-text">{children}</span>
    </div>
  )
}
