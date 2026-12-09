import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { CloseButton } from "@/components/CloseButton";
import {
  useDatePicker,
  WEEKDAY_LABELS,
  formatDateLabel,
} from "@/hooks/useDatePicker";
import type { DateShortcut } from "@/hooks/useDatePicker";
import { triggerHaptic } from "@/lib/haptic";
import { cn } from "@/lib/utils";

interface DatePickerSheetProps {
  open: boolean;
  onClose: () => void;
  /** Called with 'YYYY-MM-DD'. Parent is responsible for closing via setDatePickerOpen(false). */
  onConfirm: (date: string) => void;
  initialDate?: string;
  /**
   * 'past' (default): spending-style shortcuts (hôm qua, 2 ngày trước…).
   * 'calendar': calendar only — for picking future dates such as a due date.
   */
  variant?: "past" | "calendar";
  /** Days before this 'YYYY-MM-DD' are disabled */
  minDate?: string;
  /** Header label above the selected date (default "Ngày đã chọn") */
  label?: string;
}

// The calendar is always visible, so there is no "Tuỳ chọn" chip any more
const SHORTCUTS: { key: Exclude<DateShortcut, "custom">; label: string }[] = [
  { key: "today", label: "Hôm nay" },
  { key: "yesterday", label: "Hôm qua" },
  { key: "2days", label: "2 ngày trước" },
];

/**
 * Custom date picker overlay — does NOT use Radix Sheet.
 * Using a Radix Dialog/Sheet here would cause the parent QuickAddSheet
 * to close when this one closes (Radix DismissableLayer cross-portal events).
 * Instead this is a plain fixed overlay that slides in from the bottom.
 */
export function DatePickerSheet({
  open,
  onClose,
  onConfirm,
  initialDate,
  variant = "past",
  minDate,
  label = "Ngày đã chọn",
}: DatePickerSheetProps) {
  const calendarOnly = variant === "calendar";
  const picker = useDatePicker(initialDate);
  const [mounted, setMounted] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX - touchEndX;

    if (diff > 40) {
      picker.nextMonth();
    } else if (diff < -40) {
      picker.prevMonth();
    }
    setTouchStartX(null);
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset picker state whenever the overlay opens
  useEffect(() => {
    if (open) {
      picker.reset(initialDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDate]);

  const handleConfirm = () => {
    const date = picker.confirm();
    onConfirm(date); // parent updates its date state
    // parent also calls setDatePickerOpen(false) inside onConfirm
    // so we don't call onClose() here to avoid double-firing
  };

  if (!mounted) return null;

  // "Hôm nay · T3, 09/12" → title "Hôm nay", sub "T3, 09/12"
  const [selectedTitle, selectedSub] = formatDateLabel(picker.selectedDate).split(" · ");

  return createPortal(
    <>
      {/* Backdrop — tap to dismiss */}
      <div
        onClick={onClose}
        className="fixed inset-0 z-60 bg-black/45 backdrop-blur-[2px] transition-opacity duration-300 ease-out"
        style={{
          opacity: open ? 1 : 0,
          pointerEvents: open ? "auto" : "none",
        }}
        aria-hidden="true"
      />

      {/* Panel — slides up from bottom */}
      <div
        className="bg-bg fixed inset-x-0 bottom-0 z-70 w-full max-w-[480px] mx-auto rounded-t-2xl shadow-xl transition-transform duration-[450ms] ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform"
        style={{
          transform: open ? "translateY(0)" : "translateY(100%)",
          paddingBottom: "env(safe-area-inset-bottom)",
          pointerEvents: open ? "auto" : "none",
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Chọn ngày"
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-2.5">
          <div className="bg-border2 h-1 w-10 rounded-full" />
        </div>

        {/* Header — in flow, so nothing can slide under the close button */}
        <div className="flex items-start gap-3 px-5 pt-3 pb-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-accent/15 text-accent-dark">
            <CalendarDays size={20} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-text-muted">{label}</p>
            <p className="truncate text-[17px] font-black text-text" aria-live="polite">
              {selectedTitle}
              {selectedSub && <span className="ml-1.5 text-[13px] font-semibold text-text-muted">{selectedSub}</span>}
            </p>
          </div>
          <CloseButton onClick={onClose} className="mt-1 shrink-0" />
        </div>

        <div className="flex flex-col gap-3 px-4">
          {/* Quick shortcuts — equal-width segments */}
          {!calendarOnly && (
            <div className="grid grid-cols-3 gap-1 rounded-full bg-fill p-1" role="radiogroup" aria-label="Chọn nhanh">
              {SHORTCUTS.map((s) => {
                const active = picker.activeShortcut === s.key;
                return (
                  <button
                    key={s.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      triggerHaptic("light");
                      picker.selectShortcut(s.key);
                    }}
                    className={cn(
                      "relative !min-h-0 h-9 rounded-full text-[13px] font-bold transition-colors",
                      'after:absolute after:inset-x-0 after:-inset-y-1 after:content-[""]',
                      active ? "bg-accent text-on-accent shadow-sm" : "text-text-muted active:bg-fill-strong",
                    )}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Calendar — always visible */}
          <div
            className="rounded-[20px] border border-border bg-card px-3 pt-3 pb-2"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {/* Month navigation */}
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={picker.prevMonth}
                className="flex size-11 items-center justify-center rounded-full text-text-muted active:bg-fill transition-colors"
                aria-label="Tháng trước"
              >
                <ChevronLeft className="size-5" />
              </button>
              <span className="text-[15px] font-bold text-text">{picker.monthLabel}</span>
              <button
                type="button"
                onClick={picker.nextMonth}
                className="flex size-11 items-center justify-center rounded-full text-text-muted active:bg-fill transition-colors"
                aria-label="Tháng sau"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>

            {/* Weekday headers — weekend in accent */}
            <div className="mb-1 grid grid-cols-7">
              {WEEKDAY_LABELS.map((label, i) => (
                <div
                  key={label}
                  className={cn("py-1 text-center text-[11px] font-bold", i >= 5 ? "text-accent-dark" : "text-text-hint")}
                >
                  {label}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="flex flex-col gap-1">
              {picker.dayGrid.map((week, wi) => (
                <div key={wi} className="grid grid-cols-7">
                  {week.map((cell) => {
                    const disabled = !cell.isCurrentMonth || (!!minDate && cell.date < minDate);
                    const today = cell.isToday && cell.isCurrentMonth;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        disabled={disabled}
                        aria-pressed={cell.isSelected}
                        aria-label={formatDateLabel(cell.date)}
                        onClick={() => {
                          triggerHaptic("light");
                          picker.selectDay(cell.date);
                        }}
                        className={cn(
                          "!min-h-0 mx-auto flex size-10 items-center justify-center rounded-full font-num text-[14px] transition-colors",
                          cell.isSelected
                            ? "bg-accent font-black text-on-accent shadow-[0_6px_14px_-6px_rgba(var(--color-accent-rgb),0.8)]"
                            : today
                              ? "font-black text-accent-dark ring-[1.5px] ring-inset ring-accent/60 active:bg-fill"
                              : disabled
                                ? "pointer-events-none text-text-hint opacity-30"
                                : "font-semibold text-text active:bg-fill",
                        )}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Confirm — app-wide pill */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic("medium");
              handleConfirm();
            }}
            className="mb-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent text-on-accent shadow-accent transition-transform active:scale-[0.98]"
          >
            <span className="text-[15px] font-bold">Xác nhận</span>
            <span className="text-[12px] font-semibold opacity-75">{selectedTitle}</span>
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
