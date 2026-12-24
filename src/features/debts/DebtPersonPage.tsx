import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Check, UserRound } from 'lucide-react'
import { BackButton } from '@/components/BackButton'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { formatShort, formatVND } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import {
  DEBT_COLORS,
  formatDebtDate,
  getDebtSubject,
  getSettledDate,
  normalizePersonName,
  planOffset,
} from '@/lib/debt'
import { offsetPerson, payPerson, useDebts, type DebtView } from '@/hooks/useDebts'
import { PersonAvatar, KindIcon } from './DebtBits'
import { DebtRow } from './PersonDebtCard'
import { AnimatedVND } from './AnimatedVND'
import { PayActions } from './PayActions'
import { useDebtSheets } from './useDebtSheets'
import { itemVariants, listVariants, rowVariants } from './motion'

interface DebtPersonPageProps {
  personKey: string
  onBack: () => void
}

export function DebtPersonPage({ personKey, onBack }: DebtPersonPageProps) {
  const { isLoading, views, personNames } = useDebts()
  const sheets = useDebtSheets({ views, personNames })
  const [offsetOpen, setOffsetOpen] = useState(false)
  const [payAllOpen, setPayAllOpen] = useState(false)

  const data = useMemo(() => {
    const mine = views.filter((v) => normalizePersonName(v.debt.personName) === personKey)
    const open = mine.filter((v) => !v.debt.settledAt)
    const settled = mine
      .filter((v) => !!v.debt.settledAt)
      .sort((a, b) => (b.debt.settledAt ?? '').localeCompare(a.debt.settledAt ?? ''))
    const money = (dir: 'lend' | 'borrow') =>
      open.filter((v) => v.debt.direction === dir && v.debt.kind === 'money').reduce((s, v) => s + v.remaining, 0)
    const toCandidate = (v: DebtView) => ({ debtId: v.debt.id ?? -1, remaining: v.remaining, date: v.debt.date })
    const moneyOpen = open.filter((v) => v.debt.kind === 'money')
    const offset = planOffset(
      moneyOpen.filter((v) => v.debt.direction === 'lend').map(toCandidate),
      moneyOpen.filter((v) => v.debt.direction === 'borrow').map(toCandidate),
    )
    const sortOpen = (a: DebtView, b: DebtView) =>
      (a.debt.dueDate ?? '9999').localeCompare(b.debt.dueDate ?? '9999') || b.debt.date.localeCompare(a.debt.date)
    return {
      name: mine[0]?.debt.personName ?? '',
      open,
      lendOpen: open.filter((v) => v.debt.direction === 'lend').sort(sortOpen),
      borrowOpen: open.filter((v) => v.debt.direction === 'borrow').sort(sortOpen),
      settled,
      theyOwe: money('lend'),
      iOwe: money('borrow'),
      offsetAmount: offset.amount,
      moneyCount: moneyOpen.length,
      // A repayment can't predate the debts it covers
      lastMoneyDate: moneyOpen.reduce((d, v) => (v.debt.date > d ? v.debt.date : d), ''),
      totalEver: mine.length,
    }
  }, [views, personKey])

  const net = data.theyOwe - data.iOwe
  const openItems = data.open.filter((v) => v.debt.kind === 'item').length
  // Nothing but items left: "0đ, hoà" would hide that something is still out
  const onlyItems = openItems > 0 && data.theyOwe === 0 && data.iOwe === 0
  const balanceLabel = onlyItems
    ? 'Không nợ tiền, còn chưa trả'
    : net > 0
      ? `${data.name} đang nợ mình`
      : net < 0
        ? `Mình đang nợ ${data.name}`
        : data.open.length > 0
          ? 'Hai bên đang hoà'
          : 'Đã xong hết, không ai nợ ai'

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex h-full min-h-0 flex-col">
        {/* Same header as the list page */}
        <header className="shrink-0">
          <div className="safe-top" />
          <div className="flex items-center gap-3 px-4 pb-2">
            <BackButton onBack={onBack} />
            <h1 className="flex-1 truncate text-center text-[17px] font-bold text-text">{data.name || 'Sổ nợ'}</h1>
            <div className="w-11 shrink-0" />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto pb-10 scrollbar-hide">
          {!isLoading && data.totalEver === 0 ? (
            <div className="flex flex-col items-center px-8 pt-24 text-center">
              <UserRound size={40} className="text-text-hint" />
              <p className="mt-3 text-[14px] text-text-muted">Không còn khoản nào với người này</p>
            </div>
          ) : (
            <motion.div variants={listVariants} initial="hidden" animate="show" className="flex flex-col gap-5 px-4 pt-2">
              {/* ── Balance + what to do about it ── */}
              <motion.div variants={itemVariants} className="rounded-[24px] border border-border bg-card p-4 shadow-card">
                <div className="flex items-center gap-3">
                  <PersonAvatar name={data.name || '?'} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] leading-snug font-semibold text-text-muted">{balanceLabel}</p>
                    {onlyItems ? (
                      <p className="mt-0.5 text-[22px] leading-tight font-black text-text">{openItems} món đồ</p>
                    ) : (
                      <p
                        className="font-num mt-1 text-[clamp(22px,7.7vw,30px)] leading-none font-black tracking-tight"
                        style={{ color: net === 0 ? 'var(--color-text-muted)' : net > 0 ? DEBT_COLORS.lend : DEBT_COLORS.borrow }}
                      >
                        <AnimatedVND value={Math.abs(net)} />
                        <span className="ml-0.5 text-[16px] font-semibold">đ</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Both sides owe money → show the maths and offer to cancel out */}
                {data.offsetAmount > 0 && (
                  <div className="mt-4 flex items-center gap-3 rounded-2xl bg-fill py-2 pr-2 pl-3">
                    <div className="min-w-0 flex-1 text-[12px] leading-relaxed text-text-muted">
                      <p>
                        Nợ mình <span className="font-num font-bold text-text">{formatVND(data.theyOwe)}đ</span>
                      </p>
                      <p>
                        Mình nợ <span className="font-num font-bold text-text">{formatVND(data.iOwe)}đ</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light')
                        setOffsetOpen(true)
                      }}
                      className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent-bg px-3 text-[13px] font-bold text-accent-dark active:opacity-70"
                    >
                      <ArrowLeftRight size={15} strokeWidth={2.5} aria-hidden />
                      Bù trừ {formatShort(data.offsetAmount)}
                    </button>
                  </div>
                )}

                {net !== 0 && (
                  <div className="mt-4">
                    <PayActions
                      remaining={Math.abs(net)}
                      color={net > 0 ? DEBT_COLORS.lend : DEBT_COLORS.borrow}
                      minDate={data.lastMoneyDate}
                      onPay={(amount, date) => payPerson(data.open, amount, date)}
                      onPayAll={() => {
                        triggerHaptic('light')
                        setPayAllOpen(true)
                      }}
                    />
                  </div>
                )}
                <div className={`grid grid-cols-2 gap-2 ${net !== 0 ? 'mt-2' : 'mt-4'}`}>
                  <QuickAction
                    icon={<ArrowUpRight size={16} strokeWidth={2.75} color={DEBT_COLORS.lend} aria-hidden />}
                    label="Cho mượn"
                    onClick={() => sheets.openAdd('lend', data.name)}
                  />
                  <QuickAction
                    icon={<ArrowDownLeft size={16} strokeWidth={2.75} color={DEBT_COLORS.borrow} aria-hidden />}
                    label="Đi mượn"
                    onClick={() => sheets.openAdd('borrow', data.name)}
                  />
                </div>
              </motion.div>

              <Section title={`${data.name} nợ mình`} views={data.lendOpen} sheets={sheets} />
              <Section title={`Mình nợ ${data.name}`} views={data.borrowOpen} sheets={sheets} />

              {/* History */}
              {data.settled.length > 0 && (
                <motion.div variants={itemVariants}>
                  <p className="mb-2 px-1 text-[13px] font-bold text-text-muted">
                    Đã xong · {data.settled.length}
                  </p>
                  <div className="overflow-hidden rounded-[20px] border border-border bg-card shadow-card">
                    <AnimatePresence initial={false}>
                      {data.settled.map((v, i) => (
                        <motion.button
                          key={v.debt.id}
                          type="button"
                          variants={rowVariants}
                          initial="hidden"
                          animate="show"
                          exit="exit"
                          onClick={() => sheets.openDetail(v)}
                          className={`flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface2 ${i > 0 ? 'border-t border-border' : ''}`}
                        >
                          <span className="flex w-10 shrink-0 justify-center">
                            <KindIcon kind={v.debt.kind} color="var(--color-text-muted)" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[14px] font-semibold text-text-muted">
                              {v.debt.kind === 'item' ? getDebtSubject(v.debt) : v.debt.title || 'Tiền'}
                            </p>
                            <p className="text-[12px] text-text-hint">
                              {v.debt.direction === 'lend' ? 'Đã trả mình' : 'Mình đã trả'} ·{' '}
                              {formatDebtDate(getSettledDate(v.debt))}
                            </p>
                          </div>
                          {v.debt.kind === 'money' && (
                            <span className="font-num text-[13px] font-bold text-text-hint">{formatVND(v.debt.amount)}đ</span>
                          )}
                          <Check size={15} className="text-text-hint" />
                        </motion.button>
                      ))}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </div>
      </div>

      {sheets.sheets}

      <ConfirmDialog
        open={offsetOpen}
        onClose={() => setOffsetOpen(false)}
        variant="warning"
        onConfirm={async () => {
          setOffsetOpen(false)
          triggerHaptic('success')
          await offsetPerson(data.open)
        }}
        title={`Bù trừ ${formatVND(data.offsetAmount)}đ?`}
        description={
          net === 0
            ? 'Hai bên nợ nhau bằng nhau, bù trừ xong là sạch nợ.'
            : net > 0
              ? `Sau khi bù trừ: ${data.name} còn nợ mình ${formatVND(net)}đ.`
              : `Sau khi bù trừ: mình còn nợ ${data.name} ${formatVND(-net)}đ.`
        }
        confirmLabel="Bù trừ"
      />

      <ConfirmDialog
        open={payAllOpen}
        onClose={() => setPayAllOpen(false)}
        variant="warning"
        onConfirm={async () => {
          setPayAllOpen(false)
          triggerHaptic('success')
          await payPerson(data.open, Infinity)
        }}
        title={net > 0 ? `${data.name} trả hết ${formatVND(net)}đ?` : `Trả hết ${data.name} ${formatVND(-net)}đ?`}
        description={[
          data.offsetAmount > 0
            ? `Bù trừ ${formatVND(data.offsetAmount)}đ hai bên nợ nhau, rồi xong cả ${data.moneyCount} khoản tiền.`
            : data.moneyCount > 1
              ? `Cả ${data.moneyCount} khoản tiền sẽ được đánh dấu đã trả.`
              : 'Khoản này sẽ được đánh dấu đã trả.',
          openItems > 0 && `${openItems} món đồ vẫn còn trong sổ.`,
        ]
          .filter(Boolean)
          .join(' ')}
        confirmLabel="Trả hết"
      />
    </MotionConfig>
  )
}

function Section({
  title,
  views,
  sheets,
}: {
  title: string
  views: DebtView[]
  sheets: ReturnType<typeof useDebtSheets>
}) {
  if (views.length === 0) return null
  const color = DEBT_COLORS[views[0].debt.direction]
  return (
    <motion.div variants={itemVariants}>
      <p className="mb-2 px-1 text-[13px] font-bold" style={{ color }}>
        {title} · {views.length}
      </p>
      <div className="overflow-hidden rounded-[20px] border border-border bg-card shadow-card">
        <AnimatePresence initial={false}>
          {views.map((v, i) => (
            <motion.div key={v.debt.id} variants={rowVariants} initial="hidden" animate="show" exit="exit">
              <DebtRow
                view={v}
                color={color}
                divider={i > 0}
                onOpen={sheets.openDetail}
                onSettle={sheets.settle}
                onDelete={sheets.quickDelete}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

function QuickAction({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={() => {
        triggerHaptic('light')
        onClick()
      }}
      className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-border bg-fill text-[13px] font-bold text-text"
    >
      {icon}
      {label}
    </motion.button>
  )
}
