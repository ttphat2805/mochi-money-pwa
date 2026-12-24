import { formatShort, tint } from '@/lib/utils'
import type { FinancialSettings } from '@/types'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDownLeft, ArrowUpRight, PiggyBank, Wallet, type LucideIcon } from 'lucide-react'
import { CountUp } from '@/components/CountUp'

// Gauge geometry — semicircle from 180° (left) to 360° (right)
const CX = 120
const CY = 108
const R = 92
const STROKE = 18

function polar(deg: number, r = R) {
  const rad = (deg * Math.PI) / 180
  return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) }
}

/**
 * Arc path between two fractions (0..1) of the semicircle.
 * The large-arc flag stays 0: a fraction span maps to at most a 180° sweep,
 * so the "large" (>180°) arc is never the right choice — setting it for
 * spans > 0.5 made renderers draw the long way around the circle.
 */
function arcPath(from: number, to: number) {
  const start = polar(180 + from * 180)
  const end = polar(180 + to * 180)
  return `M ${start.x} ${start.y} A ${R} ${R} 0 0 1 ${end.x} ${end.y}`
}

/** Full 180° track split into two unambiguous 90° halves (see arcPath). */
const TRACK_PATH = `${arcPath(0, 0.5)} ${arcPath(0.5, 1)}`

type Level = 'ok' | 'warn' | 'over'

const LEVEL: Record<Level, { label: string; from: string; to: string; ink: string }> = {
  ok: { label: 'Đang ổn', from: 'var(--color-accent)', to: 'var(--color-accent-dark)', ink: 'var(--color-accent-dark)' },
  warn: { label: 'Sắp chạm trần', from: 'var(--color-warning)', to: 'var(--color-danger)', ink: 'var(--color-warning-text)' },
  over: { label: 'Chi vượt thu', from: 'var(--color-danger)', to: 'var(--color-danger)', ink: 'var(--color-danger-text)' },
}

interface MoneyFlowCardProps {
  /** 1–12 */
  month: number
  monthTotal: number
  settings: FinancialSettings | null
  /** This month's extra incomes (same source as the budget, lib/budget.ts) */
  extraIncome: number
}

/**
 * Month money-flow gauge: how much of this month's income (salary + extra
 * incomes) has gone out, and how much is still kept.
 */
export function MoneyFlowCard({ month, monthTotal, settings, extraIncome }: MoneyFlowCardProps) {
  const reduce = useReducedMotion()
  const moneyIn = (settings?.income ?? 0) + extraIncome
  const moneyOut = monthTotal
  const kept = moneyIn - moneyOut // negative = spent more than came in
  const rawPct = moneyIn > 0 ? moneyOut / moneyIn : 0
  const spentPct = Math.min(1, rawPct)

  const saving = settings?.savingTarget ?? 0

  const level: Level = rawPct > 1 ? 'over' : rawPct >= 0.85 ? 'warn' : 'ok'
  const tone = LEVEL[level]
  const knob = polar(180 + spentPct * 180)

  return (
    <div className="glass rounded-[28px] p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold text-text">Dòng tiền tháng {month}</h2>
        {moneyIn > 0 && (
          <span
            className="rounded-full px-2.5 py-1 text-[11px] font-bold"
            style={{ color: tone.ink, background: tint(tone.from, 14) }}
          >
            {tone.label}
          </span>
        )}
      </div>

      {moneyIn <= 0 ? (
        // No income configured yet — gauge has nothing to compare against
        <div className="flex items-center gap-3 pt-4 pb-2">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-fill">
            <Wallet size={18} className="text-text-muted" />
          </div>
          <p className="text-[13px] leading-relaxed text-text-muted">
            Thêm thu nhập hằng tháng trong <span className="font-semibold text-text">Cài đặt tài chính</span> để
            xem tiền vào, tiền ra và phần giữ lại được.
          </p>
        </div>
      ) : (
        <>
          {/* ── Gauge ── */}
          <div className="mt-2 flex justify-center">
            <svg
              viewBox="0 0 240 124"
              className="w-[270px] max-w-full overflow-visible"
              role="img"
              aria-label={`Đã chi ${Math.round(rawPct * 100)}% thu nhập tháng ${month}`}
            >
              <defs>
                <linearGradient id="flow-arc" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" style={{ stopColor: tone.from }} />
                  <stop offset="100%" style={{ stopColor: tone.to }} />
                </linearGradient>
              </defs>

              {/* Track */}
              <path d={TRACK_PATH} fill="none" stroke="var(--color-fill-strong)"
                strokeWidth={STROKE} strokeLinecap="round" />

              {/* Spent arc */}
              {spentPct > 0 && (
                <motion.path
                  d={arcPath(0, Math.max(spentPct, 0.02))}
                  fill="none" stroke="url(#flow-arc)"
                  strokeWidth={STROKE} strokeLinecap="round"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                />
              )}

              {/* Knob at the spent/kept boundary, shown once the arc gets there */}
              <motion.g
                key={spentPct}
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.25, delay: 0.45 }}
              >
                <circle cx={knob.x} cy={knob.y} r={13} style={{ fill: tint(tone.from, 25) }} />
                <circle cx={knob.x} cy={knob.y} r={9.5} fill="#FFFFFF" />
                <circle cx={knob.x} cy={knob.y} r={9.5} fill="none" strokeWidth={3} style={{ stroke: tone.from }} />
              </motion.g>

              {/* Center readout */}
              <text x={CX} y={CY - 22} textAnchor="middle" fill="var(--color-text)"
                fontSize="40" fontWeight="900" className="font-num">
                <CountUp as="tspan" value={Math.round(rawPct * 100)} />
                <tspan fontSize="20" dx="2" fill="var(--color-text-muted)">%</tspan>
              </text>
              <text x={CX} y={CY + 2} textAnchor="middle" fill="var(--color-text-muted)"
                fontSize="12" fontWeight="600">
                thu nhập đã chi
              </text>
            </svg>
          </div>

          {/* ── Legend tiles ── */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <FlowTile label="Tiền vào" value={moneyIn} icon={ArrowDownLeft} color="var(--color-info)" />
            <FlowTile label="Tiền ra" value={moneyOut} icon={ArrowUpRight} color={tone.from} ink={tone.ink} />
            {kept >= 0 ? (
              <FlowTile label="Giữ lại" value={kept} icon={PiggyBank} color="var(--color-success)" />
            ) : (
              <FlowTile label="Chi quá" value={-kept} icon={PiggyBank} color="var(--color-danger)" ink="var(--color-danger-text)" negative />
            )}
          </div>
          {saving > 0 && (
            <p className="mt-3 text-center text-[12px] text-text-muted">
              Mục tiêu tiết kiệm <span className="font-num font-bold text-text">{formatShort(saving)}</span>
              {kept >= saving ? ' · đang giữ được' : ` · thiếu ${formatShort(saving - kept)}`}
            </p>
          )}
        </>
      )}
    </div>
  )
}

function FlowTile({
  label,
  value,
  icon: Icon,
  color,
  ink = color,
  negative = false,
}: {
  label: string
  value: number
  icon: LucideIcon
  color: string
  /** Text shade of `color` (defaults to `color`) */
  ink?: string
  negative?: boolean
}) {
  return (
    <div className="rounded-[18px] bg-fill px-2.5 py-3">
      <div className="flex items-center gap-1.5">
        <span
          className="flex size-6 shrink-0 items-center justify-center rounded-full max-[359px]:hidden"
          style={{ background: tint(color, 18), color: ink }}
          aria-hidden
        >
          <Icon size={13} strokeWidth={2.8} />
        </span>
        <span className="truncate text-[11px] font-semibold text-text-muted">{label}</span>
      </div>
      <p className="font-num mt-2 text-[clamp(14px,4.4vw,17px)] leading-none font-black tracking-tight" style={{ color: negative ? ink : 'var(--color-text)' }}>
        {negative ? '−' : ''}<CountUp value={value} format={formatShort} />
      </p>
    </div>
  )
}
