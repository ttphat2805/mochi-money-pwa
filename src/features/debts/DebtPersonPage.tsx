import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Check, MessageCircleHeart, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { BackButton } from '@/components/BackButton'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { formatShort, formatVND, tint } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import {
  DEBT_COLORS,
  buildPersonReminderText,
  formatDebtDate,
  getDebtSubject,
  normalizePersonName,
  planOffset,
} from '@/lib/debt'
import { offsetPerson, useDebts, type DebtView } from '@/hooks/useDebts'
import { PersonAvatar, KindIcon } from './DebtBits'
import { DebtRow } from './PersonDebtCard'
import { AnimatedVND } from './AnimatedVND'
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
      totalEver: mine.length,
    }
  }, [views, personKey])

  const net = data.theyOwe - data.iOwe
  const hasLendOpen = data.lendOpen.length > 0

  const handleRemind = async () => {
    triggerHaptic('light')
    const text = buildPersonReminderText(data.name, data.lendOpen)
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        toast.success('Đã copy tin nhắn, dán gửi bạn nhé')
      }
    } catch (err) {
      if ((err as DOMException)?.name !== 'AbortError') toast.error('Không chia sẻ được')
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex h-full min-h-0 flex-col bg-bg">
        <header className="sticky top-0 z-20 border-b border-border/40 bg-bg/80 backdrop-blur-md">
          <div className="safe-top" />
          <div className="flex h-12 items-center gap-2 px-4">
            <div className="flex w-10 items-center">
              <BackButton onBack={onBack} />
            </div>
            <h1 className="flex-1 truncate text-center text-[16px] font-bold text-text">{data.name || 'Sổ nợ'}</h1>
            <div className="w-10" />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto pb-10 scrollbar-hide">
          {!isLoading && data.totalEver === 0 ? (
            <div className="flex flex-col items-center px-8 pt-24 text-center">
              <UserRound size={40} className="text-text-hint" />
              <p className="mt-3 text-[14px] text-text-muted">Không còn khoản nào với người này</p>
            </div>
          ) : (
            <motion.div variants={listVariants} initial="hidden" animate="show" className="flex flex-col gap-4 px-4 pt-5">
              {/* Identity + net */}
              <motion.div variants={itemVariants} className="flex flex-col items-center text-center">
                <PersonAvatar name={data.name || '?'} size={64} />
                <p className="mt-3 text-[12px] font-bold uppercase tracking-[1.2px] text-text-hint">
                  {net === 0 ? 'Hai bên đang hoà' : net > 0 ? `${data.name} đang nợ mình` : `Mình đang nợ ${data.name}`}
                </p>
                <p
                  className="font-num mt-1 text-[38px] font-black leading-none tracking-tight"
                  style={{ color: net === 0 ? 'var(--color-text-muted)' : net > 0 ? DEBT_COLORS.lend : DEBT_COLORS.borrow }}
                >
                  <AnimatedVND value={Math.abs(net)} />
                  <span className="ml-0.5 text-[18px] font-semibold opacity-70">đ</span>
                </p>
                {data.theyOwe > 0 && data.iOwe > 0 && (
                  <p className="mt-2 text-[12px] text-text-muted">
                    <span style={{ color: DEBT_COLORS.lend }}>Nợ mình {formatShort(data.theyOwe)}</span>
                    {' · '}
                    <span style={{ color: DEBT_COLORS.borrow }}>mình nợ {formatShort(data.iOwe)}</span>
                  </p>
                )}
              </motion.div>

              {/* Quick actions */}
              <motion.div variants={itemVariants} className="grid grid-cols-2 gap-2">
                <QuickAction
                  color={DEBT_COLORS.lend}
                  icon={<ArrowUpRight size={16} strokeWidth={2.75} />}
                  label="Cho mượn"
                  onClick={() => sheets.openAdd('lend', data.name)}
                />
                <QuickAction
                  color={DEBT_COLORS.borrow}
                  icon={<ArrowDownLeft size={16} strokeWidth={2.75} />}
                  label="Đi mượn"
                  onClick={() => sheets.openAdd('borrow', data.name)}
                />
                {data.offsetAmount > 0 && (
                  <QuickAction
                    color="var(--color-info)"
                    icon={<ArrowLeftRight size={16} strokeWidth={2.5} />}
                    label={`Bù trừ ${formatShort(data.offsetAmount)}`}
                    onClick={() => setOffsetOpen(true)}
                  />
                )}
                {hasLendOpen && (
                  <QuickAction
                    color="var(--color-borrow)"
                    icon={<MessageCircleHeart size={16} />}
                    label="Nhắc khéo"
                    onClick={handleRemind}
                  />
                )}
              </motion.div>

              <Section title={`${data.name} nợ mình`} views={data.lendOpen} sheets={sheets} />
              <Section title={`Mình nợ ${data.name}`} views={data.borrowOpen} sheets={sheets} />

              {/* History */}
              {data.settled.length > 0 && (
                <motion.div variants={itemVariants}>
                  <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-[1.2px] text-text-hint">
                    Đã xong · {data.settled.length}
                  </p>
                  <div className="overflow-hidden rounded-[20px] border border-border bg-card">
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
                          <KindIcon kind={v.debt.kind} color="var(--color-text-muted)" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold text-text-muted">
                              {v.debt.kind === 'item' ? getDebtSubject(v.debt) : v.debt.title || 'Tiền'}
                            </p>
                            <p className="text-[11px] text-text-hint">
                              {v.debt.direction === 'lend' ? 'Đã trả mình' : 'Mình đã trả'} ·{' '}
                              {formatDebtDate((v.debt.settledAt ?? '').slice(0, 10) || v.debt.date)}
                            </p>
                          </div>
                          {v.debt.kind === 'money' && (
                            <span className="font-num text-[12px] font-bold text-text-hint">{formatVND(v.debt.amount)}đ</span>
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
      <p className="mb-2 flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-[1.2px]" style={{ color }}>
        {title} · {views.length}
      </p>
      <div className="overflow-hidden rounded-[20px] border border-border bg-card">
        <AnimatePresence initial={false}>
          {views.map((v, i) => (
            <motion.div key={v.debt.id} variants={rowVariants} initial="hidden" animate="show" exit="exit">
              <DebtRow
                view={v}
                color={color}
                divider={i > 0}
                onOpen={() => sheets.openDetail(v)}
                onSettle={() => sheets.settle(v)}
                onDelete={() => sheets.quickDelete(v)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

function QuickAction({
  color,
  icon,
  label,
  onClick,
}: {
  color: string
  icon: ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={() => {
        triggerHaptic('light')
        onClick()
      }}
      className="flex h-11 items-center justify-center gap-1.5 rounded-2xl text-[13px] font-bold"
      style={{ color, background: tint(color, 12), boxShadow: `inset 0 0 0 1.5px ${tint(color, 30)}` }}
    >
      {icon}
      {label}
    </motion.button>
  )
}
