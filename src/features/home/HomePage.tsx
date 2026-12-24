import { motion } from "framer-motion";
import { useHomeData } from "@/hooks/useHomeData";
import { TopBar } from "./TopBar";
import { HeroSection } from "./HeroSection";
import { RecurringSection } from "./RecurringSection";
import { RecentTransactions } from "./RecentTransactions";
import { BudgetWarnings } from "./BudgetWarnings";
import type { TabKey } from "@/components/BottomNav";
import { useShouldShowSkeleton } from "@/hooks/useShouldShowSkeleton";
import { HomeSkeleton } from "./HomeSkeleton";
import { MochiBuddy } from "@/components/MochiBuddy";
import * as React from "react";
import { useAppStore } from "@/stores/appStore";
import { DebtHomeCard } from "@/features/debts/DebtHomeCard";
import { CloudRestoreLink } from "./CloudRestoreLink";
import { BackupNudge } from "./BackupNudge";
import { useBackupNudge } from "@/hooks/useBackupNudge";

interface HomePageProps {
  onNavigate: (tab: TabKey) => void;
  onSettings: () => void;
  onOpenDebts: () => void;
}

export function HomePage({ onNavigate, onSettings, onOpenDebts }: HomePageProps) {
  const home = useHomeData();
  const { openQuickAdd } = useAppStore();
  const backupNudge = useBackupNudge();
  const showSkeleton = useShouldShowSkeleton(home.isLoading);

  const isEmpty =
    !home.isLoading &&
    home.recentTransactions.length === 0 &&
    !home.settings?.income &&
    home.recurringItems.length === 0;

  const renderHero = React.useMemo(() => (
    <HeroSection
      settings={home.settings}
      todaySpent={home.todaySpent}
      monthSpent={home.monthSpent}
      remainingBudget={home.remainingBudget}
      dailyAllowance={home.dailyAllowance}
      spentPct={home.spentPct}
      daysLeft={home.daysLeft}
      lastMonthSpent={home.lastMonthTotal}
    />
  ), [home.settings, home.todaySpent, home.monthSpent, home.remainingBudget, home.dailyAllowance, home.spentPct, home.daysLeft, home.lastMonthTotal]);

  const showHero = !home.isLoading && !isEmpty;

  // Status-bar strip turns solid only once content scrolls under it
  const [scrolled, setScrolled] = React.useState(false);
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const next = e.currentTarget.scrollTop > 0;
    if (next !== scrolled) setScrolled(next);
  };

  return (
    // One scroll container: the band header scrolls away with the content,
    // the rounded sheet always reaches the bottom (min-h-full + flex-1).
    <div data-main-scroll className="h-full overflow-y-auto overscroll-contain" onScroll={onScroll}>
      <div className="flex min-h-full flex-col">
        {/* Keeps the status bar on color while scrolling (white iOS text) */}
        <div
          className="app-statusbar sticky top-0 z-30 shrink-0"
          data-scrolled={scrolled || undefined}
          aria-hidden
        />

        <TopBar onSettingsTap={onSettings} />
        {showHero && renderHero}

        <div className="app-sheet relative flex-1 pt-6 pb-28">
          {home.isLoading ? (
            // Skeleton after a short delay; blank before it to avoid a flash
            // on fast loads. Never the first-run screen while loading.
            showSkeleton ? <HomeSkeleton /> : null
          ) : isEmpty ? (
            <div className="flex flex-col items-center justify-center px-8 pt-10 pb-8 text-center">
              <MochiBuddy size={132} className="mb-5" />
              <h2 className="text-[20px] font-bold mb-2 text-text">Chào mừng đến Mochi!</h2>
              <p className="text-text-muted text-[14px] mb-6">Bắt đầu bằng cách ghi chi tiêu đầu tiên của bạn</p>
              <button
                type="button"
                onClick={() => openQuickAdd()}
                className="flex items-center gap-2 h-12 px-6 rounded-2xl bg-accent text-white font-bold text-[15px] shadow-accent active:scale-95 transition-transform"
              >
                <span className="text-[18px]">+</span>
                Ghi chi tiêu đầu tiên
              </button>
              <CloudRestoreLink />
              {/* Debt book works without any spending data */}
              <div className="mt-8 w-[calc(100%+2rem)] text-left">
                <DebtHomeCard onOpen={onOpenDebts} />
              </div>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="flex flex-col gap-6"
            >
              {/* Budget warnings (dismissible) + debt book entry.
                  One block without gap: when every warning is closed,
                  no empty spacing is left behind. */}
              <div className="flex flex-col empty:hidden">
                <BudgetWarnings warnings={home.categoryWarnings} />
                <DebtHomeCard onOpen={onOpenDebts} />
              </div>

              {backupNudge.visible && <BackupNudge nudge={backupNudge} />}

              {/* Recurring items for today. Its "set one up" hint waits while the
                  backup card is up: one suggestion at a time */}
              {((!home.hasAnyRecurring && !backupNudge.visible) || home.recurringItems.length > 0) && (
                <RecurringSection
                  items={home.recurringItems}
                  onToggle={home.toggleRecurring}
                  hasAnyRecurring={home.hasAnyRecurring}
                  onSettingsTap={onSettings}
                />
              )}

              {/* Recent transactions — grouped by date */}
              <RecentTransactions
                transactions={home.recentTransactions}
                onViewAll={() => onNavigate("calendar")}
              />
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
