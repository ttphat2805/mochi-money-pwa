import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { useQuickAdd } from "@/hooks/useQuickAdd";
import { triggerHaptic } from "@/lib/haptic";
import { cn, formatVND, tint } from "@/lib/utils";
import { Info, StickyNote } from "lucide-react";
import { CloseButton } from "@/components/CloseButton";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useState, useRef, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { AmountDisplay } from "./AmountDisplay";
import { BudgetWarningDialog } from "./BudgetWarningDialog";
import { CategoryGrid } from "./CategoryGrid";
import { DatePickerSheet } from "./DatePickerSheet";
import { DateSelector } from "./DateSelector";
import { FloatingSuccessAnimation } from "./FloatingSuccessAnimation";
import { NoteInput } from "./NoteInput";
import { Numpad } from "./Numpad";

/** Dismiss the on-screen keyboard if a text field is focused */
function blurActiveInput() {
  const el = document.activeElement;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.blur();
}

interface QuickAddSheetProps {
  quickAdd: ReturnType<typeof useQuickAdd>;
}

export function QuickAddSheet({ quickAdd }: QuickAddSheetProps) {
  const { isOpen } = quickAdd;
  const { inset: keyboardInset, viewportHeight } = useKeyboardInset(isOpen);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [successAnim, setSuccessAnim] = useState({
    isVisible: false,
    amount: 0,
  });
  const [initialCategoryId, setInitialCategoryId] = useState<number | null>(
    null,
  );
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  // Sync initialCategoryId during render when the sheet opens/closes.
  // This is the recommended React 18+ pattern for 'adjusting state based on props'.
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setInitialCategoryId(quickAdd.selectedCategoryId);
    } else {
      setInitialCategoryId(null);
    }
  }

  const {
    amount,
    amountDisplay,
    selectedCategoryId,
    selectedDate,
    note,
    isSaving,
    budgetWarning,
    isNote,
    sortedCategories,
    close,
    appendDigit,
    deleteDigit,
    clearAmount,
    selectCategory,
    setDate,
    setNote,
    toggleIsNote,
    addAmount,
    setAmount,
    frequentAmounts,
    save,
    confirmOverBudget,
    dismissBudgetWarning,
    canSave,
    selectedCategory,
    dateLabel,
  } = quickAdd;

  // Tell the user what's still missing instead of a silently disabled button
  const confirmLabel =
    amount <= 0
      ? "Nhập số tiền"
      : selectedCategoryId === null
        ? "Chọn danh mục"
        : `Lưu ${formatVND(amount)}đ`;

  const [showNoteTooltip, setShowNoteTooltip] = useState(false);
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-dismiss tooltip after 3s
  useEffect(() => {
    if (showNoteTooltip) {
      tooltipTimerRef.current = setTimeout(() => setShowNoteTooltip(false), 3000);
    }
    return () => {
      if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
    };
  }, [showNoteTooltip]);

  const handleSave = async () => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    const result = await save();
    if (result.success) {
      if (result.isFirst) {
        toast.success("Đã ghi thành công!", { duration: 4000 });
        triggerHaptic("success");
      } else {
        triggerHaptic("success");
        setSuccessAnim({ isVisible: true, amount: result.amount });
        setTimeout(() => setSuccessAnim({ isVisible: false, amount: 0 }), 1500);
      }
    }
  };

  const handleShortcut = (shortcutAmount: number) => {
    addAmount(shortcutAmount)
  };

  const handleOpenChange = (open: boolean) => {
    if (!open && !datePickerOpen) close();
  };

  const handleDateConfirm = (date: string) => {
    setDate(date);
    setTimeout(() => setDatePickerOpen(false), 50);
  };

  // Sort: keep initial selection at top to prevent layout jumps
  const sortedForDisplay = useMemo(
    () =>
      [...sortedCategories].sort((a, b) => {
        if (a.id === initialCategoryId) return -1;
        if (b.id === initialCategoryId) return 1;
        return 0;
      }),
    [sortedCategories, initialCategoryId],
  );

  const keyboardOpen = keyboardInset > 0;

  return (
    <>
      {/* repositionInputs off: vaul's keyboard handling can leave the drawer
          stuck at its shrunken height on iOS — we size it via useKeyboardInset */}
      <Sheet
        open={isOpen}
        onOpenChange={handleOpenChange}
        repositionInputs={false}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className={cn(
            "bg-surface rounded-t-[32px] p-0 shadow-2xl border-none flex flex-col",
          )}
          style={
            keyboardInset > 0
              ? // Keyboard open: sit right above it, fill the visible area
                { bottom: keyboardInset, height: viewportHeight - 12 }
              : { height: '92dvh', maxHeight: '96dvh' }
          }
        >
          <div className="flex flex-col h-full">
            {/* ── HEADER: close + amount + date ── */}
            <div className="px-5 pt-3 pb-2 shrink-0 bg-surface">
              {/* Top row: title + isNote switch + date + close */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {/* Title */}
                  <span className={`text-[11px] font-black tracking-[2px] uppercase ${
                    isNote ? 'text-note' : 'text-text-hint'
                  }`}>
                    {isNote ? 'Ghi chú' : 'Chi tiêu'}
                  </span>

                  {/* Compact toggle switch */}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      toggleIsNote();
                    }}
                    role="switch"
                    aria-checked={isNote}
                    aria-label="Chế độ ghi chú"
                    className="relative flex-shrink-0 flex items-center px-2 -mx-2"
                  >
                    <div className={`relative w-8 h-[18px] rounded-full transition-colors duration-200 ${
                      isNote ? 'bg-note-solid' : 'bg-border2'
                    }`}>
                      <div className={`absolute top-[2px] size-[14px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        isNote ? 'translate-x-[18px]' : 'translate-x-[2px]'
                      }`} />
                    </div>
                  </button>

                  {/* Info button + popover */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowNoteTooltip((v) => !v)}
                      aria-label="Giải thích ghi chú"
                      className="!min-h-0 flex items-center justify-center size-11 -m-[13px] rounded-full text-text-hint active:text-text-muted transition-colors"
                    >
                      <Info size={13} />
                    </button>

                    {/* Floating tooltip */}
                    {showNoteTooltip && (
                      <div
                        className="absolute top-6 left-1/2 -translate-x-1/2 z-50 w-[220px] rounded-2xl bg-surface2 border border-border shadow-xl p-3 text-left"
                        style={{ boxShadow: '0 8px 32px rgba(var(--shadow-rgb), 0.4)' }}
                      >
                        {/* Arrow */}
                        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 size-3 rotate-45 bg-surface2" />
                        <p className="text-text text-[12px] font-semibold mb-1 flex items-center gap-1">
                          <StickyNote size={12} className="text-text-muted shrink-0" />
                          Ghi chú
                          <span className="font-normal text-text-muted"> (không tính chi tiêu)</span>
                        </p>
                        <p className="text-text-muted text-[11px] leading-[1.5]">
                          Giao dịch này sẽ được lưu nhưng không ảnh hưởng đến tổng chi tiêu, ngân sách hay biểu đồ. Dùng cho các khoản như học phí, đầu tư một lần...
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <DateSelector
                    dateLabel={dateLabel}
                    onTap={() => setDatePickerOpen(true)}
                  />
                  <CloseButton onClick={close} size="sm" />
                </div>
              </div>

              {/* Big amount display */}
              <AmountDisplay
                display={amountDisplay}
                hasValue={amount > 0}
                onClear={clearAmount}
                compact
              />

              {/* Selected category pill — only while the keyboard is open and
                  the grid is squeezed out; otherwise the grid shows the
                  selection and the 28px goes to the category list */}
              {keyboardOpen && (
              <div className="flex justify-center h-7 -mt-1">
                {selectedCategory && (
                  <span
                    className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[12px] font-bold"
                    style={{
                      color: selectedCategory.color,
                      backgroundColor: tint(selectedCategory.color, 14),
                    }}
                  >
                    <CategoryIcon
                      icon={selectedCategory.icon}
                      size={13}
                      color={selectedCategory.color}
                    />
                    {selectedCategory.name}
                  </span>
                )}
              </div>
              )}
            </div>

            {/* ── Scrollable: Categories ONLY ── */}
            <div className="flex-1 overflow-y-auto scrollbar-hide px-5 min-h-0">
              {/* Category label */}
              <span className="text-text-muted text-[10px] font-black uppercase tracking-[1.5px] block mb-1.5">
                Danh mục
              </span>

              {/* Category grid */}
              <CategoryGrid
                categories={sortedForDisplay}
                selectedId={selectedCategoryId}
                compact
                onSelect={(id) => {
                  selectCategory(id);
                  triggerHaptic("light");
                  if (document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                  }
                }}
              />
              {/* Extra space for scrolling */}
              <div className="h-3" />
            </div>

            <div
              className="px-5 pb-[calc(10px+env(safe-area-inset-bottom))] shrink-0 bg-surface pt-2 border-t border-border"
            >
              {/* Keyboard closes via its own "Done" key (enterKeyHint) or by
                  tapping the numpad/categories — no overlay button needed */}
              <div className="mb-2">
                <NoteInput value={note} onChange={setNote} />
              </div>

              {/* Any numpad tap closes the note keyboard. iOS keeps the input
                  focused when a button is tapped, so blur explicitly — on click
                  (not pointerdown) so the sheet doesn't resize mid-tap. */}
              <div onClickCapture={blurActiveInput}>
                <Numpad
                  onDigit={appendDigit}
                  onDelete={deleteDigit}
                  onConfirm={handleSave}
                  onShortcut={handleShortcut}
                  onSetAmount={(value) => setAmount(value)}
                  amount={amount}
                  frequentAmounts={frequentAmounts}
                  confirmLabel={confirmLabel}
                  canConfirm={canSave}
                  isSaving={isSaving}
                  isNote={isNote}
                />
              </div>
            </div>

          </div>
        </SheetContent>
      </Sheet>

      <DatePickerSheet
        open={datePickerOpen}
        onClose={() => setDatePickerOpen(false)}
        onConfirm={handleDateConfirm}
        initialDate={selectedDate}
      />

      <BudgetWarningDialog
        warning={budgetWarning}
        onConfirm={async () => {
          const result = await confirmOverBudget();
          if (result.success) {
            triggerHaptic("success");
            setSuccessAnim({ isVisible: true, amount: result.amount });
            setTimeout(
              () => setSuccessAnim({ isVisible: false, amount: 0 }),
              1500,
            );
          }
        }}
        onCancel={dismissBudgetWarning}
      />

      <FloatingSuccessAnimation
        isVisible={successAnim.isVisible}
        amount={successAnim.amount}
      />
    </>
  );
}
