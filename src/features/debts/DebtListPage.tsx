import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { CircleCheckBig, HandCoins, Plus, Search, SearchX, X } from 'lucide-react'
import { BackButton } from '@/components/BackButton'
import { cn, formatShort, formatVND, tint } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import { DEBT_COLORS, DEBT_LABELS, debtMatchesQuery, formatDebtDate, getDebtSubject, normalizePersonName } from '@/lib/debt'
import { useDebts, type DebtView, type PersonGroup } from '@/hooks/useDebts'
import type { DebtDirection } from '@/types'
import { DebtSummaryCard } from './DebtSummaryCard'
import { PersonDebtCard } from './PersonDebtCard'
import { KindIcon, PersonAvatar } from './DebtBits'
import { useDebtSheets } from './useDebtSheets'
import { EASE_OUT_IOS, itemVariants, listVariants } from './motion'

type DebtTab = DebtDirection | 'settled'
type SettledFilter = 'all' | DebtDirection

const TAB_KEY = 'debt-active-tab'
const TAB_ORDER: DebtTab[] = ['lend', 'borrow', 'settled']

interface DebtListPageProps {
  onBack: () => void
  onOpenPerson: (personKey: string) => void
}

/** Keep only the debts matching the search; drop people left with nothing. */
function filterGroups(groups: PersonGroup[], query: string): PersonGroup[] {
  if (!query.trim()) return groups
  return groups
    .map((g) => ({ ...g, views: g.views.filter((v) => debtMatchesQuery(v.debt, query)) }))
    .filter((g) => g.views.length > 0)
}

export function DebtListPage({ onBack, onOpenPerson }: DebtListPageProps) {
  const { isLoading, groups, settled, totals, views, personNames } = useDebts()
  const sheets = useDebtSheets({ views, personNames, onOpenPerson })
  // dir: +1 = moving right through the tabs, -1 = left; drives the slide direction
  const [{ tab, dir }, setTabState] = useState<{ tab: DebtTab; dir: number }>(() => {
    const saved = localStorage.getItem(TAB_KEY)
    return { tab: saved === 'borrow' || saved === 'settled' ? saved : 'lend', dir: 1 }
  })
  const [query, setQuery] = useState('')
  const [settledFilter, setSettledFilter] = useState<SettledFilter>('all')

  const setTab = (t: DebtTab) => {
    if (t === tab) return
    triggerHaptic('light')
    localStorage.setItem(TAB_KEY, t)
    setTabState({ tab: t, dir: TAB_ORDER.indexOf(t) > TAB_ORDER.indexOf(tab) ? 1 : -1 })
  }

  const shown = useMemo(
    () => ({
      lend: filterGroups(groups.lend, query),
      borrow: filterGroups(groups.borrow, query),
      settled: settled.filter(
        (v) => (settledFilter === 'all' || v.debt.direction === settledFilter) && debtMatchesQuery(v.debt, query),
      ),
    }),
    [groups, settled, query, settledFilter],
  )

  const countOpen = (gs: PersonGroup[]) => gs.reduce((s, g) => s + g.views.length, 0)
  const tabs: { key: DebtTab; label: string; count: number; color: string }[] = [
    { key: 'lend', label: DEBT_LABELS.lend.short, count: countOpen(shown.lend), color: DEBT_COLORS.lend },
    { key: 'borrow', label: DEBT_LABELS.borrow.short, count: countOpen(shown.borrow), color: DEBT_COLORS.borrow },
    { key: 'settled', label: 'Đã xong', count: shown.settled.length, color: '#94A3B8' },
  ]

  const openAdd = () => {
    triggerHaptic('medium')
    sheets.openAdd(tab === 'borrow' ? 'borrow' : 'lend')
  }
  const hasAnyDebt = views.length > 0
  const searching = query.trim().length > 0

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex h-full min-h-0 flex-col bg-bg">
        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-border/40 bg-bg/80 backdrop-blur-md">
          <div className="safe-top" />
          <div className="flex h-12 items-center gap-2 px-4">
            <div className="flex w-10 items-center">
              <BackButton onBack={onBack} />
            </div>
            <h1 className="flex-1 text-center text-[16px] font-bold text-text">Sổ nợ</h1>
            <div className="flex w-10 items-center justify-end">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={openAdd}
                aria-label="Ghi khoản nợ mới"
                className="!min-h-0 flex size-9 items-center justify-center rounded-full bg-accent text-white shadow-lg shadow-accent/30"
              >
                <Plus size={18} strokeWidth={2.75} />
              </motion.button>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto pb-10 scrollbar-hide">
          <motion.div
            className="px-4 pt-4"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.5, ease: EASE_OUT_IOS }}
          >
            <DebtSummaryCard totals={totals} />
          </motion.div>

          {/* Sticky: search + tabs. Opaque so list text never shows through
              (backdrop-blur is weak or disabled on some phones). */}
          <div className="sticky top-0 z-20 border-b border-border/40 bg-bg px-4 pt-4 pb-3">
            {hasAnyDebt && (
              <div className="relative mb-3">
                <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-text-hint" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm theo tên, lý do, món đồ..."
                  aria-label="Tìm trong sổ nợ"
                  className="w-full rounded-xl border border-border bg-surface py-2.5 pr-10 pl-10 text-text outline-none transition-colors placeholder:text-text-hint focus:border-white/25 [&::-webkit-search-cancel-button]:hidden"
                />
                <AnimatePresence>
                  {searching && (
                    <motion.button
                      type="button"
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.6 }}
                      onClick={() => setQuery('')}
                      aria-label="Xoá tìm kiếm"
                      className="!min-h-0 absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-text-muted"
                    >
                      <X size={13} strokeWidth={2.5} />
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface p-1" role="tablist">
              {tabs.map((t) => {
                const active = tab === t.key
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.key)}
                    className="!min-h-0 relative flex h-10 items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold transition-colors duration-300"
                    style={{ color: active ? 'var(--color-text)' : 'var(--color-text-hint)' }}
                  >
                    {active && (
                      <motion.span
                        layoutId="debt-tab-pill"
                        className="absolute inset-0 rounded-xl bg-card"
                        style={{ boxShadow: `inset 0 -2px 0 ${t.color}, 0 2px 8px rgba(0,0,0,0.2)` }}
                        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                      />
                    )}
                    <span className="relative">{t.label}</span>
                    {t.count > 0 && (
                      <motion.span
                        key={t.count}
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                        className="font-num relative rounded-full px-1.5 py-px text-[10px] font-bold"
                        style={{ background: tint(t.color, active ? 22 : 12), color: t.color }}
                      >
                        {t.count}
                      </motion.span>
                    )}
                  </button>
                )
              })}
            </div>

            {/* Settled filter */}
            <AnimatePresence initial={false}>
              {tab === 'settled' && settled.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_IOS }}
                  className="overflow-hidden"
                >
                  <div className="flex gap-1.5 pt-3">
                    {(
                      [
                        { k: 'all', label: 'Tất cả', color: '#94A3B8' },
                        { k: 'lend', label: 'Người ta trả mình', color: DEBT_COLORS.lend },
                        { k: 'borrow', label: 'Mình đã trả', color: DEBT_COLORS.borrow },
                      ] as const
                    ).map((f) => {
                      const active = settledFilter === f.k
                      return (
                        <button
                          key={f.k}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light')
                            setSettledFilter(f.k)
                          }}
                          className={cn(
                            '!min-h-0 h-8 rounded-full border px-3 text-[12px] font-semibold transition-colors duration-200',
                            active ? 'text-text' : 'border-border bg-card text-text-muted',
                          )}
                          style={active ? { background: tint(f.color, 16), borderColor: tint(f.color, 45) } : undefined}
                        >
                          {f.label}
                        </button>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Content — slides in the direction of the tab change */}
          {!isLoading && (
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.div
                key={tab}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: 24 * d }),
                  center: { opacity: 1, x: 0 },
                  leave: (d: number) => ({ opacity: 0, x: -24 * d }),
                }}
                initial="enter"
                animate="center"
                exit="leave"
                transition={{ duration: 0.22, ease: EASE_OUT_IOS }}
              >
                <TabContent
                  tab={tab}
                  shown={shown}
                  searching={searching}
                  sheets={sheets}
                  onOpenPerson={onOpenPerson}
                  onAdd={openAdd}
                />
              </motion.div>
            </AnimatePresence>
          )}

          <p className="mt-6 px-8 text-center text-[11px] leading-relaxed text-text-hint">
            Vuốt trái một khoản để trả nhanh hoặc xoá.
            <br />
            Sổ nợ tách riêng, không tính vào chi tiêu hay ngân sách.
          </p>
        </div>
      </div>

      {sheets.sheets}
    </MotionConfig>
  )
}

function TabContent({
  tab,
  shown,
  searching,
  sheets,
  onOpenPerson,
  onAdd,
}: {
  tab: DebtTab
  shown: { lend: PersonGroup[]; borrow: PersonGroup[]; settled: DebtView[] }
  searching: boolean
  sheets: ReturnType<typeof useDebtSheets>
  onOpenPerson: (key: string) => void
  onAdd: () => void
}) {
  if (tab === 'settled') {
    if (shown.settled.length === 0) {
      return searching ? (
        <NoResults />
      ) : (
        <EmptyState
          icon={<CircleCheckBig size={28} />}
          color="#94A3B8"
          title="Chưa có khoản nào xong"
          hint="Khoản đã trả hết sẽ nằm ở đây"
        />
      )
    }
    return (
      <motion.div
        variants={listVariants}
        initial="hidden"
        animate="show"
        className="mx-4 divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card"
      >
        <AnimatePresence initial={false}>
          {shown.settled.map((v) => (
            <motion.div key={v.debt.id} variants={itemVariants} exit="exit" layout="position">
              <SettledRow view={v} onOpen={() => sheets.openDetail(v)} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
    )
  }

  const list = shown[tab]
  if (list.length === 0) {
    if (searching) return <NoResults />
    return (
      <EmptyState
        icon={<HandCoins size={28} />}
        color={DEBT_COLORS[tab]}
        title={tab === 'lend' ? 'Chưa ai nợ bạn' : 'Bạn không nợ ai'}
        hint={
          tab === 'lend'
            ? 'Cho bạn bè mượn tiền hay đồ? Ghi lại để khỏi quên.'
            : 'Mượn ai cái gì thì ghi lại để nhớ trả nhé.'
        }
        action={{ label: tab === 'lend' ? 'Ghi khoản cho mượn' : 'Ghi khoản đi mượn', onClick: onAdd }}
      />
    )
  }

  return (
    <motion.div variants={listVariants} initial="hidden" animate="show" className="flex flex-col gap-3 px-4">
      <AnimatePresence initial={false} mode="popLayout">
        {list.map((g) => (
          <motion.div key={g.key} variants={itemVariants} exit="exit" layout="position">
            <PersonDebtCard
              group={g}
              onOpen={sheets.openDetail}
              onOpenPerson={() => onOpenPerson(normalizePersonName(g.name))}
              onSettle={sheets.settle}
              onDelete={sheets.quickDelete}
            />
          </motion.div>
        ))}
      </AnimatePresence>
    </motion.div>
  )
}

function SettledRow({ view, onOpen }: { view: DebtView; onOpen: () => void }) {
  const { debt } = view
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.985 }}
      onClick={() => {
        triggerHaptic('light')
        onOpen()
      }}
      className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface2"
    >
      <div className="relative">
        <PersonAvatar name={debt.personName} size={36} />
        <span className="absolute -right-1 -bottom-1 rounded-full bg-card p-px">
          <KindIcon kind={debt.kind} color="#94A3B8" size={18} />
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-text">
          {debt.personName}{' '}
          <span className="font-normal text-text-hint">· {debt.direction === 'lend' ? 'đã trả mình' : 'mình đã trả'}</span>
        </p>
        <p className="truncate text-[11px] text-text-hint">
          {debt.kind === 'item' ? getDebtSubject(debt) : debt.title || 'Tiền'} · xong{' '}
          {formatDebtDate((debt.settledAt ?? '').slice(0, 10) || debt.date)}
        </p>
      </div>
      {debt.kind === 'money' ? (
        <span className="font-num text-[13px] font-bold text-text-muted">{formatVND(debt.amount)}đ</span>
      ) : debt.amount > 0 ? (
        <span className="font-num text-[11px] text-text-hint">~{formatShort(debt.amount)}</span>
      ) : null}
    </motion.button>
  )
}

function NoResults() {
  return (
    <div className="flex flex-col items-center px-6 pt-12 text-center">
      <SearchX size={30} className="text-text-hint" />
      <p className="mt-3 text-[13px] text-text-muted">Không tìm thấy khoản nào</p>
    </div>
  )
}

function EmptyState({
  icon,
  color,
  title,
  hint,
  action,
}: {
  icon: ReactNode
  color: string
  title: string
  hint: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_OUT_IOS }}
      className="flex flex-col items-center px-6 pt-10 pb-4 text-center"
    >
      <motion.div
        initial={{ scale: 0.7, rotate: -8 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.05 }}
        className="mb-4 flex size-16 items-center justify-center rounded-[22px]"
        style={{ background: tint(color, 12), color, boxShadow: `inset 0 0 0 1.5px ${tint(color, 25)}` }}
      >
        {icon}
      </motion.div>
      <p className="text-[15px] font-bold text-text">{title}</p>
      <p className="mt-1 max-w-[260px] text-[12px] text-text-muted">{hint}</p>
      {action && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={action.onClick}
          className="mt-5 flex h-11 items-center gap-2 rounded-2xl px-5 text-[14px] font-black"
          style={{ background: color, color: 'var(--color-bg)' }}
        >
          <Plus size={16} strokeWidth={3} />
          {action.label}
        </motion.button>
      )}
    </motion.div>
  )
}
