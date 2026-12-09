import { formatShort, formatVND, tint } from "@/lib/utils";
import { getRemainingBudget, getSpentPct } from "@/lib/budget";
import type { FinancialSettings } from "@/types";
import { motion, type Variants } from "framer-motion";
import { AlertTriangle, Coins, PiggyBank, Receipt, Wallet, type LucideIcon } from "lucide-react";

interface StatCardsProps {
  monthTotal: number;
  settings: FinancialSettings | null;
  /** This month's extra incomes */
  extraIncome: number;
  /** Monthly budget from lib/budget.ts (income + extra − saving) */
  monthlyBudget: number;
}

const container: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const itemVariant: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as const } },
};

// Over-budget hero: danger gradient instead of the accent one
const OVER_BG =
  "radial-gradient(120% 90% at 100% 0%, rgba(255,255,255,0.2) 0%, transparent 45%), linear-gradient(150deg, var(--color-danger) 0%, color-mix(in srgb, var(--color-danger) 70%, black) 100%)";

/**
 * Month summary (soft-UI): one accent hero for the figure that matters most —
 * budget left (or total spent without a budget) — plus calm white tiles for
 * the supporting numbers. Color lives only in the small icon wells.
 */
export function StatCards({ monthTotal, settings, extraIncome, monthlyBudget }: StatCardsProps) {
  const baseIncome = settings?.income || null;
  const income = baseIncome != null ? baseIncome + extraIncome : null;
  const saving = settings?.savingTarget || null;
  const hasBudget = baseIncome != null;
  const remaining = hasBudget ? getRemainingBudget(monthlyBudget, monthTotal) : null;
  const isOver = remaining != null && remaining < 0;
  const spentPct = hasBudget ? getSpentPct(monthTotal, monthlyBudget) : 0;

  const tiles: { label: string; value: number; icon: LucideIcon; color: string }[] = [];
  if (income != null) {
    tiles.push({ label: extraIncome > 0 ? "Thu nhập (gồm phụ)" : "Thu nhập", value: income, icon: Coins, color: "var(--color-info)" });
  }
  if (hasBudget) {
    // Without a budget the hero already shows the spend — no duplicate tile
    tiles.push({ label: "Đã chi", value: monthTotal, icon: Receipt, color: "var(--color-borrow)" });
  }
  if (saving != null) {
    tiles.push({ label: "Tiết kiệm", value: saving, icon: PiggyBank, color: "var(--color-lend)" });
  }

  const heroValue = hasBudget ? Math.abs(remaining ?? 0) : monthTotal;

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="flex flex-col gap-3">
      {/* ── Hero ── */}
      <motion.div
        variants={itemVariant}
        className="glass-accent relative overflow-hidden rounded-[28px] p-5 text-white"
        style={isOver ? { background: OVER_BG, boxShadow: "0 24px 48px -16px rgba(220,38,38,0.45)" } : undefined}
      >
        <div className="pointer-events-none absolute -top-16 -right-12 size-44 rounded-full bg-white/20 blur-3xl" aria-hidden />

        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-bold text-white/85">
              {!hasBudget ? "Đã chi tháng này" : isOver ? "Vượt ngân sách" : "Còn lại ngân sách"}
            </p>
            <p className="font-num mt-1.5 truncate text-[32px] font-black leading-none tracking-tight">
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
            <div className="mt-2 flex justify-between text-[11px] font-semibold text-white/85">
              <span>Đã dùng {Math.round(spentPct)}%</span>
              <span>Ngân sách <span className="font-num">{formatShort(monthlyBudget)}</span></span>
            </div>
          </div>
        )}
      </motion.div>

      {/* ── Supporting tiles ── */}
      {tiles.length > 0 && (
        <div className={`grid gap-2.5 ${tiles.length === 3 ? "grid-cols-3" : tiles.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
          {tiles.map(({ label, value, icon: Icon, color }) => (
            <motion.div key={label} variants={itemVariant} className="glass rounded-[22px] p-3">
              <span
                className="mb-2.5 flex size-8 items-center justify-center rounded-[11px]"
                style={{ background: tint(color, 14), color }}
                aria-hidden
              >
                <Icon size={15} strokeWidth={2.4} />
              </span>
              <p className="truncate text-[11px] font-semibold text-text-muted">{label}</p>
              <p className="font-num mt-0.5 text-[16px] font-black leading-none text-text">
                {formatShort(value).replace(/đ$/, "")}
                <span className="ml-0.5 text-[11px] font-medium text-text-hint">đ</span>
              </p>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
