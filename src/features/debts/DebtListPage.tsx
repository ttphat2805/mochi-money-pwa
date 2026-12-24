import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { CircleCheckBig, HandCoins, Plus } from 'lucide-react'
import { BackButton } from '@/components/BackButton'
import { cn, formatShort, formatVND, tint } from '@/lib/utils'
import { triggerHaptic } from '@/lib/haptic'
import { buildLendHistory, DEBT_COLORS, DEBT_LABELS, formatDebtDate, getDebtSubject, getSettledDate } from '@/lib/debt'
import { useDebts, type DebtView, type PersonGroup } from '@/hooks/useDebts'
import type { DebtDirection } from '@/types'
import { DebtSummaryCard } from './DebtSummaryCard'
import { TopBorrowerCard } from './TopBorrowerCard'
import { PersonDebtCard } from './PersonDebtCard'
import { KindIcon, PersonAvatar } from './DebtBits'
import { useDebtSheets } from './useDebtSheets'
import { LoadMore } from './LoadMore'
import { EASE_OUT_IOS, itemVariants } from './motion'

type DebtTab = DebtDirection | 'settled'
type SettledFilter = 'all' | DebtDirection

const TAB_KEY = 'debt-active-tab'
const TAB_ORDER: DebtTab[] = ['lend', 'borrow', 'settled']

interface DebtListPageProps {
  onBack: () => void
  onOpenPerson: (personKey: string) => void
  onOpenHistory: () => void
}

/** Cards / rows rendered at first; more are added while scrolling. */
const PAGE_SIZE = 10

interface ListMemory {
  settledFilter: SettledFilter
  limit: number
  scrollTop: number
}

/** Where the user was when they opened a sub-page, so back returns them there. */
let listMemory: ListMemory | null = null

export function DebtListPage({ onBack, onOpenPerson, onOpenHistory }: DebtListPageProps) {
  const { isLoading, groups, settled, totals, views, personNames } = useDebts()
  const [restored] = useState(() => listMemory)
  const scrollRef = useRef<HTMLDivElement>(null)
  const tabsTopRef = useRef<HTMLDivElement>(null)
  // dir: +1 = moving right through the tabs, -1 = left; drives the slide direction
  const [{ tab, dir }, setTabState] = useState<{ tab: DebtTab; dir: number }>(() => {
    const saved = localStorage.getItem(TAB_KEY)
    return { tab: saved === 'borrow' || saved === 'settled' ? saved : 'lend', dir: 0 }
  })
  const [settledFilter, setSettledFilter] = useState<SettledFilter>(restored?.settledFilter ?? 'all')

  // A new tab / filter starts again from the first page of results
  const listKey = `${tab}|${settledFilter}`
  const [paging, setPaging] = useState({ key: listKey, limit: restored?.limit ?? PAGE_SIZE })
  const limit = paging.key === listKey ? paging.limit : PAGE_SIZE
  const loadMore = useCallback(() => setPaging({ key: listKey, limit: limit + PAGE_SIZE }), [listKey, limit])

  const [tabsPinned, setTabsPinned] = useState(false)
  useEffect(() => {
    if (!tabsTopRef.current) return
    const observer = new IntersectionObserver(
      ([entry]) => setTabsPinned(!entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0)),
      { root: scrollRef.current },
    )
    observer.observe(tabsTopRef.current)
    return () => observer.disconnect()
  }, [])

  // Back from a sub-page: return to the same spot once the list is there
  useLayoutEffect(() => {
    if (isLoading) return
    if (listMemory && scrollRef.current) scrollRef.current.scrollTop = listMemory.scrollTop
    listMemory = null
  }, [isLoading])

  const leaveTo = useCallback(
    (open: () => void) => {
      listMemory = { settledFilter, limit, scrollTop: scrollRef.current?.scrollTop ?? 0 }
      open()
    },
    [settledFilter, limit],
  )
  const openPerson = useCallback((key: string) => leaveTo(() => onOpenPerson(key)), [leaveTo, onOpenPerson])
  const sheets = useDebtSheets({ views, personNames, onOpenPerson: openPerson })

  const setTab = (t: DebtTab) => {
    if (t === tab) return
    triggerHaptic('light')
    localStorage.setItem(TAB_KEY, t)
    setTabState({ tab: t, dir: TAB_ORDER.indexOf(t) > TAB_ORDER.indexOf(tab) ? 1 : -1 })
    // Deep in one tab → start the next one at its top, not halfway down
    const scroller = scrollRef.current
    if (scroller && tabsTopRef.current) {
      const pinnedAt = tabsTopRef.current.offsetTop
      if (scroller.scrollTop > pinnedAt) scroller.scrollTop = pinnedAt
    }
  }

  const shown = useMemo(
    () => ({
      lend: groups.lend,
      borrow: groups.borrow,
      settled: settledFilter === 'all' ? settled : settled.filter((v) => v.debt.direction === settledFilter),
    }),
    [groups, settled, settledFilter],
  )

  const countOpen = (gs: PersonGroup[]) => gs.reduce((s, g) => s + g.views.length, 0)
  const tabs: { key: DebtTab; label: string; count: number; color: string }[] = [
    { key: 'lend', label: DEBT_LABELS.lend.short, count: countOpen(shown.lend), color: DEBT_COLORS.lend },
    { key: 'borrow', label: DEBT_LABELS.borrow.short, count: countOpen(shown.borrow), color: DEBT_COLORS.borrow },
    { key: 'settled', label: 'Đã xong', count: shown.settled.length, color: 'var(--color-text-muted)' },
  ]

  const { openAdd: openAddSheet } = sheets
  const openAdd = useCallback(() => {
    triggerHaptic('medium')
    openAddSheet(tab === 'borrow' ? 'borrow' : 'lend')
  }, [openAddSheet, tab])
  const topBorrower = useMemo(() => buildLendHistory(views).borrowers[0], [views])

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex h-full min-h-0 flex-col">
        {/* Header — sits on the sheet, no divider (soft-UI) */}
        <header className="shrink-0">
          <div className="safe-top" />
          <div className="flex items-center gap-3 px-4 pb-2">
            <BackButton onBack={onBack} />
            <h1 className="flex-1 text-center text-[17px] font-bold text-text">Sổ nợ</h1>
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={openAdd}
              aria-label="Ghi khoản nợ mới"
              className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-accent text-white shadow-accent"
            >
              <Plus size={20} strokeWidth={2.75} />
            </motion.button>
          </div>
        </header>

        <div ref={scrollRef} className="relative flex-1 overflow-y-auto pb-10 scrollbar-hide">
          <motion.div
            className="flex flex-col gap-3 px-4 pt-2 pb-4"
            initial={restored ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT_IOS }}
          >
            <DebtSummaryCard totals={totals} onSelect={setTab} />
            {topBorrower && <TopBorrowerCard borrower={topBorrower} onOpen={() => leaveTo(onOpenHistory)} />}
          </motion.div>

          <div ref={tabsTopRef} aria-hidden />
          {/* Opaque while pinned, so list text never shows through (backdrop-blur
              is weak or disabled on some phones); clear otherwise. */}
          <div className={cn('sticky top-0 z-20 px-4 pt-1 pb-3', tabsPinned && 'bg-bg')}>
            <div className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-surface p-1" role="tablist">
              {tabs.map((t) => {
                const active = tab === t.key
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.key)}
                    className="!min-h-0 relative flex h-10 items-center justify-center gap-1.5 rounded-[14px] text-[13px] font-bold transition-colors duration-300"
                    style={{ color: active ? 'var(--color-text)' : 'var(--color-text-muted)' }}
                  >
                    {active && (
                      <motion.span
                        layoutId="debt-tab-pill"
                        className="absolute inset-0 rounded-[14px] bg-card shadow-card ring-1 ring-border2 dark:bg-surface2"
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
                        className="font-num relative rounded-full px-1.5 py-px text-[11px] font-bold"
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
                        { k: 'all', label: 'Tất cả', color: 'var(--color-text-muted)' },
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

          {/* Content — slides in from the side of the new tab. No exit phase, so
              a tab tap shows its list right away. */}
          {!isLoading && (
            <motion.div
              key={tab}
              initial={restored && dir === 0 ? false : { opacity: 0, x: 20 * dir }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT_IOS }}
            >
              <TabContent
                tab={tab}
                shown={shown}
                limit={limit}
                scrollRef={scrollRef}
                onLoadMore={loadMore}
                onOpen={sheets.openDetail}
                onSettle={sheets.settle}
                onDelete={sheets.quickDelete}
                onOpenPerson={openPerson}
                onAdd={openAdd}
              />
            </motion.div>
          )}

          <p className="mt-6 px-8 text-center text-[12px] leading-relaxed text-text-hint">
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

interface TabContentProps {
  tab: DebtTab
  shown: { lend: PersonGroup[]; borrow: PersonGroup[]; settled: DebtView[] }
  limit: number
  scrollRef: RefObject<HTMLDivElement | null>
  onLoadMore: () => void
  onOpen: (view: DebtView) => void
  onSettle: (view: DebtView) => void
  onDelete: (view: DebtView) => void
  onOpenPerson: (personKey: string) => void
  onAdd: () => void
}

const TabContent = memo(function TabContent({
  tab,
  shown,
  limit,
  scrollRef,
  onLoadMore,
  onOpen,
  onSettle,
  onDelete,
  onOpenPerson,
  onAdd,
}: TabContentProps) {
  if (tab === 'settled') {
    if (shown.settled.length === 0) {
      return (
        <EmptyState
          icon={<CircleCheckBig size={28} />}
          color="var(--color-text-muted)"
          title="Chưa có khoản nào xong"
          hint="Khoản đã trả hết sẽ nằm ở đây"
        />
      )
    }
    return (
      <>
        <div className="mx-4 divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card shadow-card">
          {shown.settled.slice(0, limit).map((v) => (
            <SettledRow key={v.debt.id} view={v} onOpen={onOpen} />
          ))}
        </div>
        {shown.settled.length > limit && <LoadMore scrollRef={scrollRef} onLoad={onLoadMore} />}
      </>
    )
  }

  const list = shown[tab]
  if (list.length === 0) {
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
    <>
      <div className="flex flex-col gap-3 px-4">
        <AnimatePresence initial={false} mode="popLayout">
          {list.slice(0, limit).map((g) => (
            <motion.div
              key={g.key}
              variants={itemVariants}
              initial="hidden"
              animate="show"
              exit="exit"
              layout="position"
            >
              <PersonDebtCard
                group={g}
                onOpen={onOpen}
                onOpenPerson={onOpenPerson}
                onSettle={onSettle}
                onDelete={onDelete}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {list.length > limit && <LoadMore scrollRef={scrollRef} onLoad={onLoadMore} />}
    </>
  )
})

const SettledRow = memo(function SettledRow({ view, onOpen }: { view: DebtView; onOpen: (view: DebtView) => void }) {
  const { debt } = view
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.985 }}
      onClick={() => {
        triggerHaptic('light')
        onOpen(view)
      }}
      className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface2"
    >
      <div className="relative">
        <PersonAvatar name={debt.personName} size={36} />
        <span className="absolute -right-1 -bottom-1 rounded-full bg-card p-px">
          <KindIcon kind={debt.kind} color="var(--color-text-muted)" size={18} />
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-text">
          {debt.personName}{' '}
          <span className="font-normal text-text-hint">· {debt.direction === 'lend' ? 'đã trả mình' : 'mình đã trả'}</span>
        </p>
        <p className="truncate text-[12px] text-text-hint">
          {debt.kind === 'item' ? getDebtSubject(debt) : debt.title || 'Tiền'} · xong{' '}
          {formatDebtDate(getSettledDate(debt))}
        </p>
      </div>
      {debt.kind === 'money' ? (
        <span className="font-num text-[13px] font-bold text-text-muted">{formatVND(debt.amount)}đ</span>
      ) : debt.amount > 0 ? (
        <span className="font-num text-[12px] text-text-hint">~{formatShort(debt.amount)}</span>
      ) : null}
    </motion.button>
  )
})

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
        className="soft-tile mb-4 flex size-20 items-center justify-center rounded-[26px]"
        style={{ color }}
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
          className="mt-5 flex h-12 items-center gap-2 rounded-2xl px-6 text-[14px] font-black"
          style={{ background: color, color: 'var(--color-bg)', boxShadow: `0 12px 24px -10px ${tint(color, 70)}` }}
        >
          <Plus size={16} strokeWidth={3} />
          {action.label}
        </motion.button>
      )}
    </motion.div>
  )
}
