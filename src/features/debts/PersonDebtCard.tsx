import { memo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronRight, Trash2 } from 'lucide-react'
import { formatShort, formatVND } from '@/lib/utils'
import { DEBT_COLORS, formatDebtDate, getDebtSubject } from '@/lib/debt'
import { triggerHaptic } from '@/lib/haptic'
import type { DebtView, PersonGroup } from '@/hooks/useDebts'
import { DueBadge, KindIcon, PersonAvatar } from './DebtBits'
import { SwipeRow } from './SwipeRow'
import { rowVariants } from './motion'

const CARD_CLASS = 'overflow-hidden rounded-[20px] border border-border bg-card shadow-card'

interface PersonDebtCardProps {
  group: PersonGroup
  onOpen: (view: DebtView) => void
  onOpenPerson: (personKey: string) => void
  onSettle: (view: DebtView) => void
  onDelete: (view: DebtView) => void
}

/**
 * One card per person: header with their total, then each open debt as a
 * swipeable row. A person with a single debt collapses to one row, so the
 * same amount is never shown twice (their page is one tap away in the detail).
 */
export const PersonDebtCard = memo(function PersonDebtCard({
  group,
  onOpen,
  onOpenPerson,
  onSettle,
  onDelete,
}: PersonDebtCardProps) {
  const direction = group.views[0]?.debt.direction ?? 'lend'
  const color = DEBT_COLORS[direction]
  const moneyCount = group.views.length - group.itemCount

  const meta = [
    moneyCount > 0 && `${moneyCount} khoản tiền`,
    group.itemCount > 0 && `${group.itemCount} món đồ`,
  ]
    .filter(Boolean)
    .join(' · ')

  if (group.views.length === 1) {
    const view = group.views[0]
    return (
      <div className={CARD_CLASS}>
        <DebtRow
          view={view}
          color={color}
          divider={false}
          personName={group.name}
          onOpen={onOpen}
          onSettle={onSettle}
          onDelete={onDelete}
        />
      </div>
    )
  }

  return (
    <div className={CARD_CLASS}>
      {/* Person header → person page */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light')
          onOpenPerson(group.key)
        }}
        className="flex w-full items-center gap-3 px-4 pt-3.5 pb-3 text-left transition-colors active:bg-surface2"
      >
        <PersonAvatar name={group.name} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-0.5 text-[15px] font-bold text-text">
            <span className="truncate">{group.name}</span>
            <ChevronRight size={15} className="shrink-0 text-text-hint" />
          </p>
          <p className="text-[12px] font-medium text-text-hint">{meta}</p>
        </div>
        {group.totalRemaining > 0 && (
          <p className="font-num shrink-0 text-[16px] font-black tracking-tight" style={{ color }}>
            {formatVND(group.totalRemaining)}đ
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
                onOpen={onOpen}
                onSettle={onSettle}
                onDelete={onDelete}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
})

export const DebtRow = memo(function DebtRow({
  view,
  color,
  divider,
  personName,
  onOpen,
  onSettle,
  onDelete,
}: {
  view: DebtView
  color: string
  divider: boolean
  /** Set when the row stands for the whole person: leads with avatar + name */
  personName?: string
  onOpen: (view: DebtView) => void
  onSettle: (view: DebtView) => void
  onDelete: (view: DebtView) => void
}) {
  const { debt, paid, remaining, due } = view
  const isMoney = debt.kind === 'money'
  const subject = isMoney ? debt.title || 'Tiền mặt / chuyển khoản' : getDebtSubject(debt)
  const partial = isMoney && paid > 0 && debt.amount > 0
  const paidPct = partial ? Math.min(100, (paid / debt.amount) * 100) : 0

  return (
    <SwipeRow
      onTap={() => {
        triggerHaptic('light')
        onOpen(view)
      }}
      actions={[
        {
          key: 'settle',
          label: isMoney ? 'Trả hết' : 'Đã trả',
          icon: <Check size={18} strokeWidth={3} />,
          color,
          fg: 'var(--color-bg)',
          onAction: () => onSettle(view),
        },
        { key: 'delete', label: 'Xoá', icon: <Trash2 size={18} />, color: 'var(--color-danger)', onAction: () => onDelete(view) },
      ]}
    >
      <div className="relative flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-surface2">
        {divider && <span className="absolute top-0 right-4 left-17 border-t border-border" />}
        {personName ? (
          <PersonAvatar name={personName} />
        ) : (
          <span className="flex w-10 shrink-0 justify-center">
            <KindIcon kind={debt.kind} color="var(--color-text-muted)" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className={personName ? 'truncate text-[15px] font-bold text-text' : 'truncate text-[14px] font-semibold text-text'}>
            {personName ?? subject}
          </p>
          {personName && <p className="truncate text-[13px] text-text-muted">{subject}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-[12px] text-text-hint">từ {formatDebtDate(debt.date)}</span>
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
              <p
                className={personName ? 'font-num text-[16px] font-black tracking-tight' : 'font-num text-[14px] font-bold text-text'}
                style={personName ? { color } : undefined}
              >
                {formatVND(remaining)}đ
              </p>
              {partial && <p className="font-num text-[12px] text-text-hint">/ {formatShort(debt.amount)}</p>}
            </>
          ) : debt.amount > 0 ? (
            <p className="font-num text-[12px] text-text-hint">~{formatShort(debt.amount)}</p>
          ) : null}
        </div>
      </div>
    </SwipeRow>
  )
})
