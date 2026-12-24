import { Home, Wallet, CalendarDays, BarChart2, Plus, type LucideIcon } from "lucide-react";
import { useAppStore } from "@/stores/appStore";
import { motion, AnimatePresence } from "framer-motion";
import { triggerHaptic } from "@/lib/haptic";
import { getTodayString } from "@/lib/utils";

export type TabKey = "home" | "budget" | "calendar" | "overview";

interface BottomNavProps {
  active: TabKey;
  onTab: (tab: TabKey) => void;
}

interface NavItemProps {
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
}

function NavItem({ icon: Icon, label, active, onClick }: NavItemProps) {
  const handleClick = () => {
    triggerHaptic("light");
    onClick();
  };

  return (
    <motion.button
      type="button"
      onClick={handleClick}
      whileTap={{ scale: 0.9 }}
      aria-current={active ? "page" : undefined}
      className={`relative flex flex-1 h-full flex-col items-center justify-center gap-1 transition-colors duration-300 pointer-events-auto z-10 ${
        active ? "text-accent-dark" : "text-text-hint"
      }`}
    >
      <Icon size={21} strokeWidth={active ? 2.5 : 2} />
      <span className="text-[11px] font-bold leading-none">{label}</span>
      {/* Sliding active dot — shared layoutId animates between tabs */}
      {active && (
        <motion.span
          layoutId="bottom-nav-active"
          transition={{ type: "spring", stiffness: 500, damping: 38 }}
          className="absolute bottom-1 size-1 rounded-full bg-accent"
        />
      )}
    </motion.button>
  );
}

export function BottomNav({ active, onTab }: BottomNavProps) {
  const { openQuickAdd, calendarSelectedDay } = useAppStore();

  // When on calendar tab, pre-fill the selected date (or today if none)
  const handleFabClick = () => {
    triggerHaptic("medium");
    if (active === "calendar") {
      openQuickAdd(calendarSelectedDay ?? getTodayString());
    } else {
      openQuickAdd();
    }
  };

  const today = getTodayString();
  const showDateBadge =
    active === "calendar" &&
    calendarSelectedDay !== null &&
    calendarSelectedDay !== today;

  return (
    <nav
      aria-label="Điều hướng chính"
      className="app-nav fixed bottom-0 left-0 right-0 z-50 mx-auto max-w-[480px] pointer-events-none"
    >
      {/* Bar attached to the bottom edge, rounded top (soft-UI reference) */}
      <div
        className="relative flex h-[calc(56px+max(env(safe-area-inset-bottom)-14px,8px))] w-full items-start pt-0 pointer-events-auto rounded-t-[28px] bg-card border-t border-border px-2 pb-[max(env(safe-area-inset-bottom)-14px,8px)]"
        style={{ boxShadow: "0 -10px 30px -14px rgba(var(--shadow-rgb), 0.35)" }}
      >
        {/* Raised round FAB, ringed in the bar color so it looks cut in */}
        <div className="absolute left-1/2 -top-7 -translate-x-1/2 z-20">
          <motion.button
            type="button"
            onClick={handleFabClick}
            whileTap={{ scale: 0.9 }}
            aria-label="Thêm chi tiêu"
            className="flex size-[62px] items-center justify-center rounded-full text-white"
            style={{
              background:
                "linear-gradient(150deg, rgba(var(--color-accent-rgb), 0.85) 0%, rgba(var(--color-accent-rgb), 1) 100%)",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.35), 0 12px 24px -8px rgba(var(--color-accent-rgb), 0.7), 0 0 0 6px var(--color-card)",
            }}
          >
            <Plus size={28} strokeWidth={3} />
          </motion.button>
          {/* Date badge: shows selected calendar day when it's not today */}
          <AnimatePresence>
            {showDateBadge && (
              <motion.div
                key={calendarSelectedDay}
                initial={{ opacity: 0, y: 4, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.8 }}
                transition={{ duration: 0.2 }}
                className="absolute -top-2.5 -right-3 bg-text text-card text-[10px] font-black px-1.5 py-0.5 rounded-full leading-tight pointer-events-none whitespace-nowrap border-2 border-card"
              >
                {calendarSelectedDay
                  ? calendarSelectedDay.slice(8) + '/' + calendarSelectedDay.slice(5, 7)
                  : ''}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <NavItem
          icon={Home}
          label="Trang chủ"
          active={active === "home"}
          onClick={() => onTab("home")}
        />
        <NavItem
          icon={Wallet}
          label="Ngân sách"
          active={active === "budget"}
          onClick={() => onTab("budget")}
        />

        {/* Center spacer for FAB */}
        <div className="w-[72px] shrink-0 pointer-events-none" />

        <NavItem
          icon={CalendarDays}
          label="Lịch"
          active={active === "calendar"}
          onClick={() => onTab("calendar")}
        />
        <NavItem
          icon={BarChart2}
          label="Tổng quan"
          active={active === "overview"}
          onClick={() => onTab("overview")}
        />
      </div>
    </nav>
  );
}
