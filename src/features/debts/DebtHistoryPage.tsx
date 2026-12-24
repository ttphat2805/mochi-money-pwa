import { useMemo, useState } from 'react'
import { motion, MotionConfig } from 'framer-motion'
import { ChevronRight, HandCoins } from 'lucide-react'
import { BackButton } from '@/components/BackButton'
import { CuteDecor } from '@/components/CuteDecor'
import { useDebts } from '@/hooks/useDebts'
import { buildLendHistory, DEBT_COLORS, formatDebtDate, type BorrowerStats } from '@/lib/debt'
import { triggerHaptic } from '@/lib/haptic'
import { cn, formatVND } from '@/lib/utils'
import { PersonAvatar } from './DebtBits'
import { EASE_OUT_IOS } from './motion'

type SortKey = 'total' | 'recent'

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'total', label: 'Nhiều nhất' },
  { key: 'recent', label: 'Gần đây' },
]

interface DebtHistoryPageProps {
  onBack: () => void
  onOpenPerson: (personKey: string) => void
}

/** Everyone who ever borrowed from me (repaid or not) and the most I ever had lent out. */
export function DebtHistoryPage({ onBack, onOpenPerson }: DebtHistoryPageProps) {
  const { isLoading, views } = useDebts()
  const [sort, setSort] = useState<SortKey>('total')
  const history = useMemo(() => buildLendHistory(views), [views])
  const borrowers = useMemo(
    () =>
      sort === 'total'
        ? history.borrowers
        : [...history.borrowers].sort((a, b) => b.lastDate.localeCompare(a.lastDate)),
    [history, sort],
  )
  const { peak, largest } = history
  const topTotal = history.borrowers[0]?.totalLent ?? 0

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex h-full min-h-0 flex-col">
        <header className="shrink-0">
          <div className="safe-top" />
          <div className="flex items-center gap-3 px-4 pb-2">
            <BackButton onBack={onBack} />
            <h1 className="flex-1 truncate text-center text-[17px] font-bold text-text">Lịch sử cho mượn</h1>
            <div className="w-11 shrink-0" />
          </div>
        </header>

        {!isLoading && (
          <motion.div
            className="flex-1 overflow-y-auto px-4 pt-2 pb-10 scrollbar-hide"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT_IOS }}
          >
            {borrowers.length === 0 ? (
              <div className="flex flex-col items-center px-4 pt-24 text-center">
                <HandCoins size={36} className="text-text-hint" />
                <p className="mt-3 text-[15px] font-bold text-text">Chưa ai mượn bạn</p>
                <p className="mt-1 text-[13px] text-text-muted">Khoản cho mượn, kể cả đã trả, sẽ được tổng kết ở đây.</p>
              </div>
            ) : (
              <>
                {peak && (
                  <section className="glass-accent relative isolate overflow-hidden rounded-[24px] p-4 text-white">
                    <CuteDecor scene="card" />
                    <p className="text-[13px] font-bold text-white/90">Tổng nợ cao nhất cùng lúc</p>
                    <p className="font-num mt-1.5 text-[clamp(24px,8.2vw,32px)] leading-none font-black tracking-tight">
                      {formatVND(peak.amount)}
                      <span className="ml-0.5 text-[16px] font-semibold">đ</span>
                    </p>
                    <p className="mt-1.5 text-[12px] font-medium text-white/90">
                      Người ta nợ bạn nhiều nhất vào ngày {formatDebtDate(peak.date)}
                    </p>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <Stat label="Tổng từng cho mượn" amount={history.totalLent} />
                      {largest && <Stat label="Khoản lớn nhất" amount={largest.amount} hint={largest.personName} />}
                    </div>
                  </section>
                )}

                <div className="mt-5 mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-[14px] font-bold text-text">{borrowers.length} người từng mượn</h2>
                  <div className="flex shrink-0 gap-1.5">
                    {SORTS.map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        aria-pressed={sort === s.key}
                        onClick={() => {
                          triggerHaptic('light')
                          setSort(s.key)
                        }}
                        className={cn(
                          'relative !min-h-0 h-8 shrink-0 whitespace-nowrap rounded-full border px-3 text-[12px] font-semibold transition-colors after:absolute after:-inset-y-1.5 after:inset-x-0',
                          sort === s.key ? 'border-accent/40 bg-accent-bg text-accent-dark' : 'border-border bg-card text-text-muted',
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card shadow-card">
                  {borrowers.map((b) => (
                    <BorrowerRow key={b.key} borrower={b} topTotal={topTotal} onOpen={() => onOpenPerson(b.key)} />
                  ))}
                </div>
                <p className="mt-4 text-center text-[12px] text-text-hint">Không tính các khoản đã xoá.</p>
              </>
            )}
          </motion.div>
        )}
      </div>
    </MotionConfig>
  )
}

function Stat({ label, amount, hint }: { label: string; amount: number; hint?: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[12px] font-semibold text-white/90">{label}</p>
      <p className="font-num mt-0.5 text-[clamp(13px,4.1vw,16px)] leading-tight font-bold tracking-tight">{formatVND(amount)}đ</p>
      {hint && <p className="truncate text-[12px] font-medium text-white/90">{hint}</p>}
    </div>
  )
}

function getStatus(b: BorrowerStats): string | null {
  const parts = [b.remaining > 0 && `Còn nợ ${formatVND(b.remaining)}đ`, b.openItemCount > 0 && `giữ ${b.openItemCount} món đồ`]
  return parts.filter(Boolean).join(' · ') || null
}

function BorrowerRow({ borrower: b, topTotal, onOpen }: { borrower: BorrowerStats; topTotal: number; onOpen: () => void }) {
  const status = getStatus(b)
  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic('light')
        onOpen()
      }}
      // content-visibility: rows off screen cost nothing to lay out or paint
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors [contain-intrinsic-size:auto_84px] [content-visibility:auto] active:bg-surface2"
    >
      <PersonAvatar name={b.name} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-[15px] font-bold text-text">{b.name}</p>
          <p className="font-num shrink-0 text-[14px] font-bold text-text">
            {b.totalLent > 0 ? `${formatVND(b.totalLent)}đ` : `${b.itemCount} món đồ`}
          </p>
        </div>
        <p className="mt-0.5 text-[12px] text-text-hint">
          {b.count} lần · gần nhất {formatDebtDate(b.lastDate)}
        </p>
        <p className="text-[12px] font-semibold" style={{ color: status ? DEBT_COLORS.lend : 'var(--color-text-hint)' }}>
          {status ? status[0].toLocaleUpperCase('vi') + status.slice(1) : 'Đã trả hết'}
        </p>
        {b.totalLent > 0 && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-fill-strong" aria-hidden>
            <div className="h-full rounded-full bg-accent" style={{ width: `${(b.totalLent / topTotal) * 100}%` }} />
          </div>
        )}
      </div>
      <ChevronRight size={16} className="shrink-0 text-text-hint" />
    </button>
  )
}
