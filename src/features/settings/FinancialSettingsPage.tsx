import { useState, useEffect } from "react";
import { Plus, Trash2, TriangleAlert } from "lucide-react";
import { CloseButton } from "@/components/CloseButton";
import { BackButton } from "@/components/BackButton";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  formatVND,
  getDaysInMonth,
  getTodayString,
  getCurrentMonthString,
} from "@/lib/utils";
import { useFinancialSettings } from "@/hooks/useFinancialSettings";
import { getMonthlyBudget, getPlannedDailyBudget } from "@/lib/budget";

interface FinancialSettingsPageProps {
  onBack: () => void;
}

// ── VND text input with realtime formatting ─────────────────────

function VNDInput({
  label,
  helper,
  value,
  onChange,
  placeholder = "0",
}: {
  label: string;
  helper: string;
  value: number;
  onChange: (v: number) => void;
  placeholder?: string;
}) {
  const [raw, setRaw] = useState(value > 0 ? formatVND(value) : "");

  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setRaw(value > 0 ? formatVND(value) : "");
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "");
    const num = parseInt(digits || "0", 10);
    setRaw(digits ? formatVND(num) : "");
    onChange(num);
  };

  const clear = () => {
    setRaw("");
    onChange(0);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-text-hint text-[10px] font-medium uppercase tracking-[1.2px]">
        {label}
      </span>
      <div className="border-border flex items-center rounded-xl border bg-card px-4 py-3 gap-2 focus-within:border-accent transition-colors">
        <input
          inputMode="numeric"
          type="text"
          enterKeyHint="done"
          autoComplete="off"
          value={raw}
          onChange={handleChange}
          placeholder={placeholder}
          className="font-num flex-1 text-[20px] bg-transparent outline-none placeholder:text-text-hint"
        />
        {raw ? (
          <CloseButton onClick={clear} size="sm" label="Xoá số tiền" />
        ) : null}
        <span className="text-text-muted text-[16px] shrink-0">đ</span>
      </div>
      <p className="text-text-hint text-[11px]">{helper}</p>
    </div>
  );
}

// ── Preview card ─────────────────────────────────────────────────

function PreviewCard({
  income,
  extraIncome,
  saving,
  totalFixed,
  daysInMonth,
}: {
  income: number;
  extraIncome: number;
  saving: number;
  totalFixed: number;
  daysInMonth: number;
}) {
  // Same definition as the Budget tab (lib/budget.ts). Fixed expenses are
  // NOT subtracted: they're posted as transactions on their pay day and
  // counted as spending then.
  const totalIncome = income + extraIncome;
  const budget = getMonthlyBudget({ income, extraIncome, savingTarget: saving });
  const daily = getPlannedDailyBudget(budget, daysInMonth);
  const isOver = income > 0 && totalIncome < saving;
  const fixedExceedsBudget = !isOver && totalFixed > budget;

  if (income === 0) return null;

  const pctOf = (v: number) =>
    totalIncome > 0 ? Math.round((v / totalIncome) * 100) : 0;

  return (
    <div className="rounded-[14px] border border-border bg-card p-4">
      <p className="text-text-muted text-[11px] font-medium uppercase tracking-[1px] mb-3">
        Phân bổ thu nhập tháng này
      </p>

      {isOver ? (
        <p className="text-danger text-[13px] font-medium flex items-center gap-1.5">
          <TriangleAlert size={14} className="shrink-0" />
          Thu nhập không đủ cho mục tiêu tiết kiệm
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {extraIncome > 0 && (
            <PreviewRow
              label="Thu nhập (gồm thu nhập phụ)"
              amount={totalIncome}
              pct={100}
              color="var(--color-text-muted)"
            />
          )}
          <PreviewRow
            label="Tiết kiệm"
            amount={saving}
            pct={pctOf(saving)}
            color="var(--color-info)"
          />
          <PreviewRow
            label="Ngân sách chi tiêu"
            amount={budget}
            pct={pctOf(budget)}
            color="var(--color-accent-dark)"
            bold
          />

          {totalFixed > 0 && (
            <div className="flex flex-col gap-0.5 pl-4">
              <PreviewRow
                label="Trong đó chi phí cố định"
                amount={totalFixed}
                pct={pctOf(totalFixed)}
                color="var(--color-text-muted)"
              />
              <p className="text-text-hint text-[11px] pl-4">
                Đã bao gồm trong chi tiêu khi đến hạn
              </p>
              {fixedExceedsBudget && (
                <p className="text-danger text-[11px] font-medium flex items-center gap-1 pl-4">
                  <TriangleAlert size={12} className="shrink-0" />
                  Chi phí cố định vượt ngân sách chi tiêu
                </p>
              )}
            </div>
          )}

          <div className="mt-3 rounded-xl bg-accent-bg px-4 py-3 border border-accent/20">
            <p className="text-text-muted text-[11px]">Bình quân mỗi ngày (cả tháng)</p>
            <p className="font-num text-accent-dark text-[18px] font-semibold mt-0.5">
              ~{formatVND(daily)}đ
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function PreviewRow({
  label,
  amount,
  pct,
  color,
  bold = false,
}: {
  label: string;
  amount: number;
  pct: number;
  color: string;
  bold?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between text-[13px] ${bold ? "font-semibold" : ""}`}
    >
      <div className="flex items-center gap-2">
        <div
          className="size-2 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
        <span className="text-text">{label}</span>
      </div>
      <div className="flex items-center gap-2 font-num">
        <span className="text-text-muted">{formatVND(amount)}đ</span>
        <span className="text-text-hint text-[11px] w-8 text-right">
          {pct}%
        </span>
      </div>
    </div>
  );
}

// ── Extra income mini-sheet ───────────────────────────────────────

function ExtraIncomeSection({
  extraIncomes,
  onAdd,
  onDelete,
}: {
  extraIncomes: ReturnType<typeof useFinancialSettings>["extraIncomes"];
  onAdd: (name: string, amount: number) => void;
  onDelete: (id: number) => void;
}) {
  const [addOpen, setAddOpen] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-text-hint text-[10px] font-medium uppercase tracking-[1.2px]">
          Thu nhập phụ tháng này
        </span>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="flex items-center gap-1 text-accent text-[12px] font-medium"
        >
          <Plus className="size-3" />
          Thêm
        </button>
      </div>

      {extraIncomes.length > 0 ? (
        <div className="rounded-xl border border-border bg-card divide-y divide-border">
          {extraIncomes.map((ei) => (
            <div
              key={ei.id}
              className="flex items-center justify-between px-4 py-3"
            >
              <div>
                <p className="text-[13px] font-medium">{ei.name}</p>
                {ei.note && (
                  <p className="text-text-muted text-[11px]">{ei.note}</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-num text-[13px] text-text-muted">
                  +{formatVND(ei.amount)}đ
                </span>
                <button
                  type="button"
                  onClick={() => ei.id != null && onDelete(ei.id)}
                  className="text-text-hint hover:text-danger transition-colors"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-text-hint text-[12px]">
          Freelance, thưởng, bán đồ...
        </p>
      )}

      {/* Add extra income inline dialog */}
      <ExtraIncomeDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSave={(name, amount) => {
          onAdd(name, amount);
          setAddOpen(false);
        }}
      />
    </div>
  );
}

function ExtraIncomeDialog({
  open,
  onClose,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (name: string, amount: number) => void;
}) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState(0);
  const [display, setDisplay] = useState("");

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setName("");
      setAmount(0);
      setDisplay("");
    }
  }

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "");
    const num = parseInt(digits || "0", 10);
    setAmount(num);
    setDisplay(num === 0 ? "" : new Intl.NumberFormat("vi-VN").format(num));
  };

  const handleSave = () => {
    if (!name.trim() || amount === 0) return;
    onSave(name.trim(), amount);
  };

  const canSave = name.trim().length > 0 && amount > 0;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        showCloseButton={true}
        style={{
          background: "var(--color-card)",
          borderRadius: 20,
          padding: 0,
          maxWidth: 320,
          width: "calc(100% - 48px)",
          border: "1px solid var(--color-border)",
          boxShadow: "0 8px 40px rgba(var(--shadow-rgb), 0.35)",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "20px 20px 0",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
          }}
        >
          <div>
            <h3
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: "var(--color-text)",
                margin: 0,
              }}
            >
              Thêm thu nhập phụ
            </h3>
            <p
              style={{
                fontSize: 12,
                color: "var(--color-text-muted)",
                margin: "3px 0 0",
              }}
            >
              Thu nhập ngoài lương tháng này
            </p>
          </div>
        </div>

        {/* Form */}
        <div style={{ padding: "16px 20px" }}>
          {/* Name input */}
          <div style={{ marginBottom: 12 }}>
            <label
              style={{
                fontSize: 11,
                fontWeight: 500,
                color: "var(--color-text-hint)",
                textTransform: "uppercase",
                letterSpacing: "0.6px",
                display: "block",
                marginBottom: 6,
              }}
            >
              Tên khoản
            </label>
            <input
              type="text"
              enterKeyHint="done"
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Freelance tháng 3..."
              autoFocus
              style={{
                width: "100%",
                height: 44,
                borderRadius: 12,
                border: "1.5px solid var(--color-border2)",
                background: "var(--color-surface)",
                padding: "0 14px",
                fontSize: 16, // prevents iOS zoom
                color: "var(--color-text)",
                outline: "none",
                fontFamily: "inherit",
                transition: "border-color 0.15s",
              }}
              onFocus={(e) => (e.target.style.borderColor = "var(--color-accent)")}
              onBlur={(e) => (e.target.style.borderColor = "var(--color-border2)")}
            />
          </div>

          {/* Amount input */}
          <div style={{ marginBottom: 4 }}>
            <label
              style={{
                fontSize: 11,
                fontWeight: 500,
                color: "var(--color-text-hint)",
                textTransform: "uppercase",
                letterSpacing: "0.6px",
                display: "block",
                marginBottom: 6,
              }}
            >
              Số tiền
            </label>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                enterKeyHint="done"
                autoComplete="off"
                inputMode="numeric"
                value={display}
                onChange={handleAmountChange}
                placeholder="0"
                style={{
                  width: "100%",
                  height: 52,
                  borderRadius: 12,
                  border: "1.5px solid var(--color-border2)",
                  background: amount > 0 ? "var(--color-accent-bg)" : "var(--color-surface)",
                  padding: "0 40px 0 14px",
                  fontSize: 20, // large mono font, also prevents zoom
                  fontWeight: 700,
                  fontFamily: "JetBrains Mono, monospace",
                  color: amount > 0 ? "var(--color-accent-dark)" : "var(--color-text-hint)",
                  outline: "none",
                  transition: "background-color 0.15s, border-color 0.15s",
                  borderColor: amount > 0 ? "var(--color-accent-h2)" : "var(--color-border2)",
                }}
                onFocus={(e) =>
                  (e.target.style.borderColor =
                    amount > 0 ? "var(--color-accent-h2)" : "var(--color-accent)")
                }
                onBlur={(e) => {
                  e.target.style.borderColor =
                    amount > 0 ? "var(--color-accent-h2)" : "var(--color-border2)";
                }}
              />
              {/* đ suffix */}
              <span
                style={{
                  position: "absolute",
                  right: 14,
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: 14,
                  color: "var(--color-text-hint)",
                  pointerEvents: "none",
                }}
              >
                đ
              </span>
              {/* Clear button */}
              {amount > 0 && (
                <CloseButton
                  onClick={() => {
                    setAmount(0);
                    setDisplay("");
                  }}
                  size="sm"
                  label="Xoá số tiền"
                  className="absolute right-8 top-1/2 -translate-y-1/2 size-5 [&_svg]:size-2.5"
                />
              )}
            </div>
          </div>
        </div>

        {/* Divider */}
        <div style={{ height: "0.5px", background: "var(--color-border)" }} />

        {/* Action buttons */}
        <div
          style={{
            display: "flex",
            padding: "12px 16px 16px",
            gap: 10,
          }}
        >
          <button
            onClick={onClose}
            style={{
              flex: 1,
              height: 44,
              borderRadius: 12,
              background: "var(--color-surface)",
              border: "none",
              fontSize: 14,
              fontWeight: 500,
              color: "var(--color-text-muted)",
              cursor: "pointer",
              fontFamily: "inherit",
              transition: "background 0.15s",
            }}
            onTouchStart={(e) => (e.currentTarget.style.background = "var(--color-surface2)")}
            onTouchEnd={(e) => (e.currentTarget.style.background = "var(--color-surface)")}
          >
            Huỷ
          </button>
            <button
            onClick={handleSave}
            disabled={!canSave}
            className={`flex-2 h-11 rounded-xl border-none text-[14px] font-bold transition-all btn-premium ${
              canSave 
                ? "bg-accent text-white shadow-accent active-scale" 
                : "bg-surface text-text-hint opacity-50 cursor-default"
            }`}
          >
            Thêm
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────

export function FinancialSettingsPage({ onBack }: FinancialSettingsPageProps) {
  const fin = useFinancialSettings();

  const [income, setIncome] = useState(fin.settings?.income ?? 0);
  const [saving, setSaving] = useState(fin.settings?.savingTarget ?? 0);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Sync with DB values when they load
  useEffect(() => {
    if (fin.settings) {
      setIncome(fin.settings.income ?? 0);
      setSaving(fin.settings.savingTarget ?? 0);
    }
  }, [fin.settings]);

  const todayStr = getTodayString();
  const [yr, mo] = todayStr.split("-").map(Number);
  const daysInMonth = getDaysInMonth(yr, mo);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await fin.saveSettings(income, saving);
      onBack();
    } finally {
      setIsSaving(false);
    }
  };

  const handleClear = async () => {
    await fin.clearSettings();
    setIncome(0);
    setSaving(0);
    setClearDialogOpen(false);
  };

  return (
    <>
      <div className="flex h-full min-h-0 flex-col relative">
        {/* Header */}
        <header className="flex items-center gap-3 px-4 py-3 safe-top">
          <BackButton onBack={onBack} />
          <h1 className="flex-1 text-center text-base font-semibold">
            Tài chính
          </h1>
          <div className="size-8" />
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto pb-32">
          <div className="flex flex-col gap-5 px-4 pt-4">
            {/* Section 1 — Income & Saving */}
            <div className="flex flex-col gap-3">
              <span className="text-text-hint text-[10px] font-medium uppercase tracking-[1.2px]">
                Thu nhập & Tiết kiệm
              </span>
              <VNDInput
                label="Thu nhập hằng tháng"
                helper="Lương, thu nhập chính"
                value={income}
                onChange={setIncome}
              />
              <VNDInput
                label="Mục tiêu tiết kiệm / tháng"
                helper="Số tiền cụ thể, không phải %"
                value={saving}
                onChange={setSaving}
              />
            </div>

            {/* Section 2 — Computed preview */}
            <PreviewCard
              income={income}
              extraIncome={fin.extraIncomes.reduce((sum, e) => sum + e.amount, 0)}
              saving={saving}
              totalFixed={fin.totalFixed}
              daysInMonth={daysInMonth}
            />

            {/* Section 3 — Extra income */}
            <ExtraIncomeSection
              extraIncomes={fin.extraIncomes}
              onAdd={(name, amount) => {
                const monthKey = getCurrentMonthString();
                void fin.addExtraIncome({ name, amount, monthKey });
              }}
              onDelete={(id) => void fin.deleteExtraIncome(id)}
            />

            {/* Clear link */}
            {fin.isConfigured && (
              <button
                type="button"
                onClick={() => setClearDialogOpen(true)}
                className="self-center text-danger text-[12px]"
              >
                Xoá cài đặt tài chính
              </button>
            )}
          </div>
        </div>

        {/* Save button */}
        <div className="fixed max-w-[480px] mx-auto bottom-0 inset-x-0 bg-bg/80 backdrop-blur-md border-t border-border/50 px-6 py-4 safe-bottom">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="bg-accent shadow-accent flex h-12 w-full items-center justify-center rounded-[20px] text-white text-[15px] font-bold disabled:opacity-60 active-scale btn-premium"
          >
            {isSaving ? "Đang lưu..." : "Lưu cài đặt"}
          </button>
        </div>
      </div>

      {/* Confirm clear dialog */}
      <Dialog
        open={clearDialogOpen}
        onOpenChange={(o) => !o && setClearDialogOpen(false)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xoá cài đặt tài chính?</DialogTitle>
            <DialogDescription>
              Màn hình chính sẽ trở về chế độ đơn giản, không hiển thị ngân
              sách.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row gap-2 pt-2">
            <Button
              variant="ghost"
              className="flex-1"
              onClick={() => setClearDialogOpen(false)}
            >
              Huỷ
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={handleClear}
            >
              Xoá
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
