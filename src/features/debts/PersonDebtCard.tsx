import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronRight, Trash2 } from 'lucide-react'
import { formatShort, formatVND, tint } from '@/lib/utils'
import { DEBT_COLORS, formatDebtDate, getDebtSubject } from '@/lib/debt'
import { triggerHaptic } from '@/lib/haptic'
import type { DebtView, PersonGroup } from '@/hooks/useDebts'
import { DueBadge, KindIcon, PersonAvatar } from './DebtBits'
import { SwipeRow } from './SwipeRow'
import { rowVariants } from './motion'

interface PersonDebtCardProps {
  group: PersonGroup
  onOpen: (view: DebtView) => void
  onOpenPerson: () => void
  onSettle: (view: DebtView) => void
  onDelete: (view: DebtView) => void
}

/** One card per person: header with their total, then each open debt as a swipeable row. */
export function PersonDebtCard({ group, onOpen, onOpenPerson, onSettle, onDelete }: PersonDebtCardProps) {
  const direction = group.views[0]?.debt.direction ?? 'lend'
  const color = DEBT_COLORS[direction]
  const moneyCount = group.views.length - group.itemCount

  const meta = [
    moneyCount > 0 && `${moneyCount} khoản tiền`,
    group.itemCount > 0 && `${group.itemCount} món đồ`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="glass overflow-hidden rounded-[24px]">
      {/* Person header → person page */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light')
          onOpenPerson()
        }}
        className="flex w-full items-center gap-3 px-4 pt-3.5 pb-3 text-left transition-colors active:bg-surface2"
      >
        <PersonAvatar name={group.name} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-0.5 truncate text-[15px] font-bold text-text">
            {group.name}
            <ChevronRight size={15} className="shrink-0 text-text-hint" />
          </p>
          <p className="text-[11px] font-medium text-text-hint">{meta}</p>
        </div>
        {group.totalRemaining > 0 && (
          <p
            className="font-num rounded-full px-3 py-1.5 text-[15px] font-black tracking-tight"
            style={{ color, background: tint(color, 12) }}
          >
            {formatShort(group.totalRemaining)}
          </p>
        )}
      </button>

      {/* Debt rows */}
      <div className="border-t border-border">
        <AnimatePresence initial={false}>
          {group.views.map((v, i) => (
            <motion.div key={v.debt.id} variants={rowVariants} initial="hidden" animate="show" exit="exit">
              <DebtRow
                view={v}
                color={color}
                divider={i > 0}
                onOpen={() => onOpen(v)}
                onSettle={() => onSettle(v)}
                onDelete={() => onDelete(v)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

export function DebtRow({
  view,
  color,
  divider,
  onOpen,
  onSettle,
  onDelete,
}: {
  view: DebtView
  color: string
  divider: boolean
  onOpen: () => void
  onSettle: () => void
  onDelete: () => void
}) {
  const { debt, paid, remaining, due } = view
  const isMoney = debt.kind === 'money'
  const partial = isMoney && paid > 0 && debt.amount > 0
  const paidPct = partial ? Math.min(100, (paid / debt.amount) * 100) : 0

  return (
    <SwipeRow
      onTap={() => {
        triggerHaptic('light')
        onOpen()
      }}
      actions={[
        {
          key: 'settle',
          label: isMoney ? 'Trả hết' : 'Đã trả',
          icon: <Check size={18} strokeWidth={3} />,
          color,
          fg: 'var(--color-bg)',
          onAction: onSettle,
        },
        { key: 'delete', label: 'Xoá', icon: <Trash2 size={18} />, color: 'var(--color-danger)', onAction: onDelete },
      ]}
    >
      <div className="relative flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-surface2">
        {divider && <span className="absolute right-4 left-16 top-0 border-t border-border" />}
        <KindIcon kind={debt.kind} color={color} />

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-text">
            {isMoney ? debt.title || 'Tiền mặt / chuyển khoản' : getDebtSubject(debt)}
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <span className="text-[11px] text-text-hint">từ {formatDebtDate(debt.date)}</span>
            <DueBadge due={due} />
          </div>
          {partial && (
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-fill-strong">
              <motion.div
                className="h-full rounded-full"
                style={{ background: color }}
                initial={false}
                animate={{ width: `${paidPct}%` }}
                transition={{ type: 'spring', bounce: 0, duration: 0.6 }}
              />
            </div>
          )}
        </div>

        <div className="shrink-0 text-right">
          {isMoney ? (
            <>
              <p className="font-num text-[13px] font-bold text-text">{formatVND(remaining)}đ</p>
              {partial && <p className="font-num text-[10px] text-text-hint">/ {formatShort(debt.amount)}</p>}
            </>
          ) : debt.amount > 0 ? (
            <p className="font-num text-[11px] text-text-hint">~{formatShort(debt.amount)}</p>
          ) : null}
        </div>
        <ChevronRight size={16} className="shrink-0 text-text-hint" />
      </div>
    </SwipeRow>
  )
}
