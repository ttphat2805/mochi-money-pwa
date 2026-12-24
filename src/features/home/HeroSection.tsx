import { formatVND, formatShort } from '@/lib/utils'
import { AlertTriangle, CalendarDays, PiggyBank, Receipt, Sparkles, Sun, Target, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'
import type { FinancialSettings } from '@/types'
import { motion, useReducedMotion } from 'framer-motion'
import { CountUp } from '@/components/CountUp'
import * as React from 'react'

// Rendered on the accent band (.app-frame): text on the band is white in both
// themes. Stat cards are liquid glass on the band, so they follow the accent.

/** Step the hero font down so huge amounts (e.g. 99.999.999.999) fit. */
function heroFontSize(text: string): number {
  if (text.length > 15) return 24
  if (text.length > 13) return 28
  if (text.length > 11) return 32
  if (text.length > 9) return 38
  return 46
}

// ── Floating decor (on the band) ──────────────────────────────

type Floater = {
  key: string
  /** "đ" coin or a glass bubble with an icon */
  content: 'coin' | LucideIcon
  size: number
  pos: React.CSSProperties
  /** float cycle (s), phase offset (s), tilt (deg) */
  dur: number
  delay: number
  tilt: number
}

// Placed in the band's empty corners — clear of the number, label and chips
const FLOATERS: Floater[] = [
  // Coins sit in the empty strip right of the trend chip, clear of the cards
  // below (card tops start ~137px down, float drift is ≤ 7px)
  { key: 'coin-lg', content: 'coin', size: 40, pos: { right: 22, top: 64 }, dur: 5, delay: 0, tilt: -8 },
  { key: 'coin-sm', content: 'coin', size: 24, pos: { right: 78, top: 82 }, dur: 6.5, delay: -2, tilt: 10 },
  { key: 'sparkle', content: Sparkles, size: 28, pos: { right: 14, top: 2 }, dur: 4.2, delay: -1, tilt: 12 },
  { key: 'piggy', content: PiggyBank, size: 34, pos: { left: 14, bottom: 2 }, dur: 5.6, delay: -3, tilt: -10 },
  { key: 'receipt', content: Receipt, size: 28, pos: { right: 22, bottom: 6 }, dur: 4.8, delay: -1.5, tilt: 8 },
]

function FloatingDecor() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {FLOATERS.map((f) => {
        const style = {
          ...f.pos,
          width: f.size,
          height: f.size,
          '--float-dur': `${f.dur}s`,
          '--float-delay': `${f.delay}s`,
          '--float-tilt': `${f.tilt}deg`,
        } as React.CSSProperties
        return f.content === 'coin' ? (
          <span key={f.key} className="hero-float hero-coin" style={{ ...style, fontSize: f.size * 0.46 }}>$</span>
        ) : (
          <span key={f.key} className="hero-float hero-bubble" style={style}>
            <f.content size={Math.round(f.size * 0.48)} strokeWidth={2.4} />
          </span>
        )
      })}
    </div>
  )
}

// ── Bank-style stat card ──────────────────────────────────────

interface StatCard {
  key: string
  label: string
  value: number
  sub: string
  icon: LucideIcon
}

function StatCardView({ card, index }: { card: StatCard; index: number }) {
  const reduce = useReducedMotion()
  const Icon = card.icon

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, x: 40, rotate: 2 }}
      animate={{ opacity: 1, x: 0, rotate: 0 }}
      transition={{ delay: 0.15 + index * 0.1, type: 'spring', bounce: 0.3, duration: 0.7 }}
      className="hero-card liquid-glass-on-accent snap-start"
    >
      <span className="hero-card-shine" aria-hidden />
      <div className="flex items-start justify-between">
        {/* Generic card chip */}
        <span className="hero-card-chip" aria-hidden />
        <span className="flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold">
          <Icon size={12} strokeWidth={2.6} aria-hidden />
          {card.label}
        </span>
      </div>
      <p className="mt-6 text-[11px] font-semibold text-white/85">{card.sub}</p>
      <p className="font-num mt-1 text-[26px] leading-none font-black tracking-tight tabular-nums">
        <CountUp value={card.value} format={formatVND} duration={1000 + index * 150} />
        <span className="ml-1 text-[14px] font-bold text-white/80">đ</span>
      </p>
    </motion.div>
  )
}

function CardCarousel({ cards }: { cards: StatCard[] }) {
  const [active, setActive] = React.useState(0)
  const trackRef = React.useRef<HTMLDivElement>(null)

  const onScroll = () => {
    const el = trackRef.current
    const first = el?.firstElementChild as HTMLElement | null
    if (!el || !first) return
    const step = first.offsetWidth + 12 // card + gap-3
    setActive(Math.min(cards.length - 1, Math.round(el.scrollLeft / step)))
  }

  return (
    <div className="relative z-10 pb-6">
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="scrollbar-hide flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pt-1 pb-8"
      >
        {cards.map((c, i) => (
          <StatCardView key={c.key} card={c} index={i} />
        ))}
        {/* trailing spacer so the last card can snap to the start */}
        <span className="w-2 shrink-0" aria-hidden />
      </div>
      {cards.length > 1 && (
        <div className="-mt-4 flex justify-center gap-1.5" aria-hidden>
          {cards.map((c, i) => (
            <motion.span
              key={c.key}
              animate={{ width: i === active ? 18 : 6, opacity: i === active ? 1 : 0.35 }}
              transition={{ type: 'spring', bounce: 0.3, duration: 0.4 }}
              className="h-1.5 rounded-full bg-white"
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Hero ──────────────────────────────────────────────────────

interface HeroSectionProps {
  settings: FinancialSettings | null
  todaySpent: number
  monthSpent: number
  remainingBudget: number | null
  dailyAllowance: number | null
  spentPct: number | null
  daysLeft?: number
  lastMonthSpent?: number
}

export const HeroSection = React.memo(({
  settings,
  todaySpent,
  monthSpent,
  remainingBudget,
  dailyAllowance,
  spentPct,
  daysLeft = 0,
  lastMonthSpent = 0,
}: HeroSectionProps) => {
  const reduce = useReducedMotion()
  const hasIncome = !!settings?.income
  const pctInt = spentPct !== null ? Math.round(spentPct * 100) : null
  const isOver = hasIncome && (remainingBudget ?? 0) < 0

  const heroTarget = hasIncome ? Math.abs(remainingBudget ?? 0) : monthSpent
  const sign = isOver ? '-' : ''
  // Size from the final value so the font doesn't step while counting
  const fontSize = heroFontSize(`${sign}${formatVND(heroTarget)}`)

  // Trend vs last month
  const hasTrend = lastMonthSpent > 0
  const diff = monthSpent - lastMonthSpent
  const isIncrease = diff > 0
  const trendPct = hasTrend ? Math.abs(Math.round((diff / lastMonthSpent) * 100)) : 0

  const cards: StatCard[] = [
    { key: 'today', label: 'Hôm nay', value: todaySpent, sub: 'Đã chi hôm nay', icon: Sun },
    {
      key: 'month',
      label: 'Tháng này',
      value: monthSpent,
      sub: hasIncome && pctInt !== null ? `${pctInt}% ngân sách · còn ${daysLeft} ngày` : 'Đã chi tháng này',
      icon: CalendarDays,
    },
  ]
  if (hasIncome && dailyAllowance !== null) {
    cards.push({
      key: 'daily',
      label: 'Mỗi ngày',
      value: Math.max(0, Math.round(dailyAllowance)),
      sub: 'Nên tiêu tối đa mỗi ngày',
      icon: Target,
    })
  }

  return (
    <div className="relative">
      <FloatingDecor />

      <div className="relative z-10 px-5 pt-1 pb-5 text-white">
        {/* ── Big number + side label (like "Total balance") ── */}
        <div className="flex items-end gap-3">
          <p className="flex min-w-0 items-start gap-1">
            <span className="mt-1 text-[18px] font-bold text-white/75">đ</span>
            <span
              className="font-num min-w-0 leading-none font-black tracking-tighter tabular-nums"
              style={{ fontSize: `min(${fontSize}px, ${((fontSize / 375) * 100).toFixed(1)}vw)`, textShadow: '0 4px 16px rgba(0,0,0,0.15)' }}
            >
              {sign}<CountUp value={heroTarget} format={formatVND} />
            </span>
          </p>
          <p className="mb-1 shrink-0 text-[12px] leading-tight font-bold text-white/85">
            {hasIncome ? (isOver ? 'Vượt' : 'Còn lại') : 'Đã chi'}
            <br />
            tháng này
          </p>
        </div>

        {/* ── Underline = budget used (grows in) ── */}
        {hasIncome && pctInt !== null && (
          <div
            className="mt-3 h-[3px] w-full max-w-[280px] overflow-hidden rounded-full bg-white/25"
            role="progressbar"
            aria-valuenow={pctInt}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Đã dùng ngân sách tháng"
          >
            <motion.div
              initial={reduce ? false : { width: 0 }}
              animate={{ width: `${Math.min(100, pctInt)}%` }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
              className="h-full rounded-full"
              style={{ background: isOver ? '#FECACA' : '#FFFFFF', boxShadow: '0 0 10px rgba(255,255,255,0.6)' }}
            />
          </div>
        )}

        {/* ── Status chips ── */}
        {(isOver || hasTrend) && (
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.3 }}
            className="mt-3 flex flex-wrap items-center gap-2"
          >
            {isOver && (
              <span className="flex h-7 items-center gap-1 rounded-full bg-danger px-3 text-[11px] font-black text-white shadow-[0_6px_14px_-6px_rgba(0,0,0,0.4)]">
                <AlertTriangle size={12} strokeWidth={2.8} aria-hidden />
                Vượt ngân sách
              </span>
            )}
            {hasTrend && (
              <span className="glass-on-accent flex h-7 items-center gap-1 rounded-full px-3 text-[11px] font-bold">
                {isIncrease ? <TrendingUp size={12} strokeWidth={2.6} aria-hidden /> : <TrendingDown size={12} strokeWidth={2.6} aria-hidden />}
                <span className="font-num">{isIncrease ? '+' : '−'}{formatShort(Math.abs(diff))}</span>
                {trendPct > 0 && <span className="font-num opacity-80">· {trendPct}%</span>}
                <span className="opacity-80">so với tháng trước</span>
              </span>
            )}
          </motion.div>
        )}
      </div>

      {/* ── Swipeable liquid-glass cards ── */}
      <CardCarousel cards={cards} />
    </div>
  )
})
