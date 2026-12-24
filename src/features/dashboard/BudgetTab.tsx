import { useState } from "react";
import { useBudget, type CategoryBudgetItem } from "@/hooks/useBudget";
import { triggerHaptic } from "@/lib/haptic";
import { formatBudgetPct, formatShort, formatVND, cn, inkColor, tint } from "@/lib/utils";
import { Settings2, PiggyBank, BarChart3, ChevronDown, Pencil, Plus } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useAppStore } from "@/stores/appStore";
import { useShouldShowSkeleton } from "@/hooks/useShouldShowSkeleton";
import { BUDGET_STATUS_COLORS, getBudgetStatus } from "@/types";
import { BudgetSkeleton } from "./BudgetSkeleton";
import { motion } from "framer-motion";
import { ChangeLabel } from "./ChangeLabel";

// ── Compact progress ring ─────────────────────────────────────

const RING_R = 40;
const RING_STROKE = 10;
const RING_C = 2 * Math.PI * RING_R;

// ── Small pill action with a ≥44px invisible hit area ─────────────

// `!min-h-0` overrides the global 44px button height; the ::after pad keeps
// the tap target ≥ 44px.
const pillActionClass = cn(
  "relative !min-h-0 h-8 inline-flex items-center gap-1 text-[11px] font-bold px-3 rounded-full active:scale-95 transition-all",
  'after:absolute after:-inset-x-1 after:-inset-y-1.5 after:content-[""]',
);

const pillActionStyle = {
  color: "var(--color-accent-dark)",
  background: "rgba(var(--color-accent-rgb), 0.16)",
  boxShadow: "inset 0 0 0 1px rgba(var(--color-accent-rgb), 0.3)",
};

// ── Inline limit editor (shared by limited + unlimited categories) ──

function LimitEditor({
  budget,
  cat,
}: {
  budget: ReturnType<typeof useBudget>;
  cat: CategoryBudgetItem;
}) {
  const close = () => {
    triggerHaptic("light");
    budget.setSettingLimitFor(null);
  };
  const save = () => {
    triggerHaptic("light");
    void budget.saveLimit(cat.id!, budget.limitAmount);
  };

  return (
    <div className="animate-in slide-in-from-top-2 duration-200">
      <div className="flex items-center bg-fill rounded-[18px] p-1.5 border border-border">
        <input
          type="text"
          autoComplete="off"
          pattern="[0-9]*"
          inputMode="numeric"
          enterKeyHint="done"
          autoFocus
          aria-label={`Giới hạn hằng tháng cho ${cat.name}`}
          placeholder="Nhập số tiền..."
          value={budget.limitInput}
          onChange={(e) => budget.handleLimitInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") budget.setSettingLimitFor(null);
          }}
          className="flex-1 min-w-0 bg-transparent px-3 py-2 text-[14px] font-bold text-text focus:outline-none"
        />
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={close}
            aria-label="Huỷ đặt giới hạn"
            className="px-2 py-2 text-[12px] font-bold text-text-hint active:scale-95 transition-transform"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={save}
            aria-label={`Lưu giới hạn cho ${cat.name}`}
            className="px-4 py-2 bg-accent text-white text-[12px] font-bold rounded-[14px] shadow-accent whitespace-nowrap active:scale-95 transition-transform"
          >
            Lưu
          </button>
        </div>
      </div>
      {cat.limitPerMonth != null && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            void budget.removeLimit(cat.id!);
          }}
          className="mt-1 px-2 text-[12px] font-bold text-danger active:scale-95 transition-transform"
        >
          Bỏ giới hạn
        </button>
      )}
    </div>
  );
}

// ── Budget Tab ─────────────────────────────────────────────────

export function BudgetTab() {
  const budget = useBudget();
  const openQuickAdd = useAppStore(s => s.openQuickAdd);
  const showSkeleton = useShouldShowSkeleton(budget.isLoading);
  const [showIdleCats, setShowIdleCats] = useState(false);

  // While loading, render the skeleton (after its short delay) or nothing —
  // never the "not configured" / empty copy built from default values
  if (budget.isLoading) return showSkeleton ? <BudgetSkeleton /> : null;

  if (!budget.isConfigured) {
    return (
      <div className="mx-4 mt-2 glass rounded-[24px] flex flex-col items-center justify-center py-16 px-8 text-center animate-in fade-in duration-150">
        <PiggyBank size={44} className="text-text-hint mb-4" />
        <p className="text-[15px] font-semibold text-text mb-2">Chưa đặt thu nhập</p>
        <p className="text-[13px] text-text-muted">
          Vào Cài đặt → Tài chính để thiết lập thu nhập và ngân sách hàng tháng
        </p>
        <div className="mt-4 flex items-center gap-1.5 text-[12px] text-text-hint">
          <Settings2 size={13} />
          Cài đặt → Tài chính
        </div>
      </div>
    );
  }

  const catsWithLimit = budget.categoriesWithBudget
    .filter((c) => c.limitPerMonth)
    .sort((a, b) => b.pct - a.pct);

  const catsWithoutLimit = budget.categoriesWithBudget.filter((c) => !c.limitPerMonth);
  const spendingNoLimit = catsWithoutLimit.filter((c) => c.spent > 0);
  // Unlimited + unused categories stay reachable (collapsed) so a limit can be
  // set before spending starts
  const idleNoLimit = catsWithoutLimit.filter((c) => c.spent <= 0);

  const isOverBudget = budget.remaining < 0;

  // Ring color: personal accent while healthy, then amber → orange → red as
  // spending approaches/exceeds the budget
  const pctFrac = budget.spentPct / 100;
  const ringColor =
    pctFrac > 1
      ? 'var(--color-danger)'
      : pctFrac >= 0.8
        ? BUDGET_STATUS_COLORS.danger
        : pctFrac >= 0.6
          ? BUDGET_STATUS_COLORS.warning
          : 'var(--color-accent)';
  // Text shade: status colors are darkened on light surfaces (inkColor)
  const ringInk = pctFrac >= 0.6 ? inkColor(ringColor) : 'var(--color-accent-dark)';

  const renderNoLimitRow = (cat: CategoryBudgetItem, i: number) => {
    const isSettingThis = budget.settingLimitFor === cat.id;
    return (
      <div key={cat.id} className={cn(i > 0 && "border-t border-border")}>
        <div className="flex items-center gap-3 px-4 py-2.5">
          <div
            className="size-9 rounded-[12px] flex items-center justify-center shrink-0"
            style={{ background: tint(cat.color, 16) }}
          >
            <CategoryIcon icon={cat.icon} size={17} color={cat.color} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] text-text font-bold truncate leading-tight">{cat.name}</p>
            <p className="text-[11px] text-text-hint font-medium">
              {cat.spent > 0 ? <>Đã chi <span className="font-num font-bold text-text-muted">{formatShort(cat.spent)}</span></> : "Chưa chi"}
              {cat.lastMonthSamePeriodSpent > 0 && (
                <ChangeLabel current={cat.spent} previous={cat.lastMonthSamePeriodSpent} className="ml-2" />
              )}
            </p>
          </div>
          {!isSettingThis && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                budget.openSetLimit(cat);
              }}
              aria-label={`Đặt giới hạn cho ${cat.name}`}
              className={pillActionClass}
              style={pillActionStyle}
            >
              <Plus size={12} strokeWidth={2.8} aria-hidden />
              Giới hạn
            </button>
          )}
        </div>

        {isSettingThis && (
          <div className="px-4 pb-3">
            <LimitEditor budget={budget} cat={cat} />
          </div>
        )}
      </div>
    );
  };

  const renderLimitRow = (cat: CategoryBudgetItem, i: number) => {
    const status = getBudgetStatus(cat.spent, cat.limitPerMonth);
    const statusColor = BUDGET_STATUS_COLORS[status];
    // Healthy → category color; warning levels/over → status color
    const barColor = status === 'ok' ? cat.color : statusColor;
    const isSettingThis = budget.settingLimitFor === cat.id;

    return (
      <div key={cat.id} className={cn(i > 0 && "border-t border-border")}>
        <div className="flex items-center gap-1 pr-2">
          {/* Row body — tap to add a transaction in this category */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              openQuickAdd(undefined, cat.id);
            }}
            aria-label={`Thêm chi tiêu cho ${cat.name}`}
            className="flex flex-1 min-w-0 items-center gap-3 py-3 pl-4 text-left active:bg-fill transition-colors"
          >
            <div
              className="size-10 rounded-[13px] flex items-center justify-center shrink-0"
              style={{ background: tint(cat.color, 16) }}
            >
              <CategoryIcon icon={cat.icon} size={19} color={cat.color} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-[14px] font-bold text-text truncate leading-tight">{cat.name}</h3>
                {cat.lastMonthSamePeriodSpent > 0 && (
                  <ChangeLabel current={cat.spent} previous={cat.lastMonthSamePeriodSpent} className="shrink-0" />
                )}
                <span
                  className="ml-auto shrink-0 font-num text-[12px] font-black"
                  style={{ color: status === 'ok' ? 'var(--color-text-muted)' : inkColor(statusColor) }}
                >
                  {formatBudgetPct(cat.pct)}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 bg-fill-strong rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: Math.min(100, cat.pct) + "%" }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                  className="h-full rounded-full"
                  style={{ background: barColor }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[11px] font-medium text-text-hint">
                <span>
                  <span className="font-num font-bold text-text-muted">{formatShort(cat.spent)}</span> / {formatShort(cat.limitPerMonth!)}
                </span>
                <span className={cn("font-num font-bold", cat.remaining >= 0 ? "text-success" : "text-danger-text")}>
                  {cat.remaining >= 0 ? `Còn ${formatShort(cat.remaining)}` : `Vượt ${formatShort(Math.abs(cat.remaining))}`}
                </span>
              </div>
            </div>
          </button>

          {!isSettingThis && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                budget.openSetLimit(cat);
              }}
              aria-label={`Sửa giới hạn cho ${cat.name}`}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-hint active:bg-fill transition-colors"
            >
              <Pencil size={15} aria-hidden />
            </button>
          )}
        </div>

        {isSettingThis && (
          <div className="px-4 pb-3">
            <LimitEditor budget={budget} cat={cat} />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5 px-4 pt-1 pb-32 animate-in fade-in duration-150">
      {/* ── Overview: compact ring + numbers ── */}
      <div className="glass rounded-[24px] p-4">
        <div className="flex items-center gap-4">
          <div className="relative size-[100px] shrink-0">
            <svg
              viewBox="0 0 100 100"
              className="size-full -rotate-90"
              role="img"
              aria-label={`Đã dùng ${Math.round(budget.spentPct)}% ngân sách tháng này`}
            >
              <circle cx="50" cy="50" r={RING_R} fill="none" stroke="var(--color-fill-strong)" strokeWidth={RING_STROKE} />
              <motion.circle
                cx="50" cy="50" r={RING_R} fill="none"
                stroke={ringColor} strokeWidth={RING_STROKE} strokeLinecap="round"
                strokeDasharray={RING_C}
                initial={{ strokeDashoffset: RING_C }}
                animate={{ strokeDashoffset: RING_C * (1 - Math.min(1, Math.max(pctFrac, 0.02))) }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-num text-[22px] font-black leading-none" style={{ color: ringInk }}>
                {Math.round(budget.spentPct)}%
              </span>
              <span className="mt-0.5 text-[11px] font-semibold text-text-hint">đã dùng</span>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p className={cn("text-[12px] font-bold", isOverBudget ? "text-danger-text" : "text-text-muted")}>
              {isOverBudget ? "Vượt ngân sách" : "Còn lại"}
            </p>
            <p className={cn("font-num text-[24px] font-black leading-tight tracking-tight", isOverBudget ? "text-danger-text" : "text-text")}>
              {isOverBudget ? "-" : ""}{formatVND(Math.abs(budget.remaining))}<span className="ml-0.5 text-[14px] text-text-muted">đ</span>
            </p>
            <p className="mt-1 text-[12px] font-medium text-text-muted">
              Đã chi <span className="font-num font-bold text-text">{formatShort(budget.totalSpent)}</span> / {formatShort(budget.flexAmount)}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-[14px] bg-fill px-3 py-2 text-[12px] font-medium text-text-muted">
          <span>Còn <span className="font-num font-bold text-text">{budget.daysLeft}</span> ngày</span>
          {budget.dailyAllowance != null ? (
            <span>
              Mỗi ngày ~<span className="font-num font-bold text-accent-dark">{formatShort(Math.round(budget.dailyAllowance))}</span>
            </span>
          ) : (
            <span className="font-bold text-danger-text">Đã vượt ngân sách</span>
          )}
        </div>
      </div>

      {/* ── Categories with a limit ── */}
      {catsWithLimit.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <div className="px-1 flex items-center justify-between">
            <span className="section-title">Theo danh mục</span>
            <span className="text-[11px] font-num text-text-hint">{catsWithLimit.length}</span>
          </div>
          <div className="glass rounded-[22px] overflow-hidden">
            {catsWithLimit.map(renderLimitRow)}
          </div>
        </section>
      )}

      {/* ── Categories without a limit ── */}
      {catsWithoutLimit.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <p className="section-title px-1">Chưa đặt giới hạn</p>
          <div className="glass rounded-[22px] overflow-hidden">
            {spendingNoLimit.map(renderNoLimitRow)}

            {idleNoLimit.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setShowIdleCats((v) => !v);
                  }}
                  aria-expanded={showIdleCats}
                  className={cn(
                    "w-full flex items-center justify-between px-4 py-3 text-[13px] font-semibold text-text-muted",
                    spendingNoLimit.length > 0 && "border-t border-border",
                  )}
                >
                  <span>Danh mục chưa chi tiêu ({idleNoLimit.length})</span>
                  <ChevronDown
                    size={16}
                    aria-hidden
                    className={cn("transition-transform", showIdleCats && "rotate-180")}
                  />
                </button>
                {showIdleCats && (
                  <div className="border-t border-border">
                    {idleNoLimit.map(renderNoLimitRow)}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {catsWithLimit.length === 0 && catsWithoutLimit.length === 0 && (
        <div className="glass rounded-[24px] flex flex-col items-center justify-center py-16 text-center">
          <BarChart3 size={40} className="text-text-hint mb-4" />
          <p className="text-[14px] font-bold text-text-muted">Chưa có danh mục</p>
        </div>
      )}
    </div>
  );
}
