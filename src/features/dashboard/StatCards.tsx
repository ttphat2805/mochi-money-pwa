import { CuteDecor } from "@/components/CuteDecor";
import { formatShort, formatVND } from "@/lib/utils";
import { getRemainingBudget, getSpentPct } from "@/lib/budget";
import { motion } from "framer-motion";
import { AlertTriangle, Wallet } from "lucide-react";

interface StatCardsProps {
  /** 1–12 */
  month: number;
  monthTotal: number;
  hasBudget: boolean;
  /** Monthly budget from lib/budget.ts (income + extra − saving) */
  monthlyBudget: number;
}

// Over-budget hero: danger gradient instead of the accent one
const OVER_BG =
  "radial-gradient(120% 90% at 100% 0%, rgba(255,255,255,0.2) 0%, transparent 45%), linear-gradient(150deg, var(--color-danger) 0%, color-mix(in srgb, var(--color-danger) 70%, black) 100%)";

/**
 * Month hero: budget left — or total spent without a budget. Income, spending
 * and savings are in the money-flow card below, so they are not repeated here.
 */
export function StatCards({ month, monthTotal, hasBudget, monthlyBudget }: StatCardsProps) {
  const remaining = hasBudget ? getRemainingBudget(monthlyBudget, monthTotal) : null;
  const isOver = remaining != null && remaining < 0;
  const spentPct = hasBudget ? getSpentPct(monthTotal, monthlyBudget) : 0;
  const heroValue = hasBudget ? Math.abs(remaining ?? 0) : monthTotal;

  return (
    <div
      className="glass-accent relative isolate overflow-hidden rounded-[28px] p-5 text-white"
      style={isOver ? { background: OVER_BG, boxShadow: "0 24px 48px -16px rgba(220,38,38,0.45)" } : undefined}
    >
      <CuteDecor scene="card" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-bold text-white/85">
            {!hasBudget ? `Đã chi tháng ${month}` : isOver ? "Vượt ngân sách" : "Còn lại ngân sách"}
          </p>
          <p className="font-num mt-1.5 text-[clamp(24px,8.2vw,32px)] font-black leading-none tracking-tight">
            {isOver ? "−" : ""}
            {formatVND(heroValue)}
            <span className="ml-0.5 text-[15px] font-semibold text-white/75">đ</span>
          </p>
        </div>
        <span className="glass-on-accent flex size-11 shrink-0 items-center justify-center rounded-[15px]" aria-hidden>
          {isOver ? <AlertTriangle size={20} strokeWidth={2.4} /> : <Wallet size={20} strokeWidth={2.2} />}
        </span>
      </div>

      {hasBudget && (
        <div className="relative mt-4">
          <div
            className="h-2 overflow-hidden rounded-full bg-white/25"
            role="progressbar"
            aria-label="Đã dùng ngân sách tháng"
            aria-valuenow={Math.round(spentPct)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <motion.div
              className="h-full rounded-full bg-white"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, spentPct)}%` }}
              transition={{ type: "spring", bounce: 0, duration: 0.9 }}
            />
          </div>
          <div className="mt-2 flex justify-between text-[12px] font-semibold text-white/90">
            <span>Đã dùng {Math.round(spentPct)}%</span>
            <span>Ngân sách <span className="font-num">{formatShort(monthlyBudget)}</span></span>
          </div>
        </div>
      )}
    </div>
  );
}
