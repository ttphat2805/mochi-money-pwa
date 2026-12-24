import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { AnimatePresence } from "framer-motion";
import { Toaster } from "@/components/ui/sonner";
import { MotionConfig } from "framer-motion";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { BottomNav, type TabKey } from "@/components/BottomNav";
import { QuickAddSheet } from "@/features/quick-add/QuickAddSheet";
import { useQuickAdd } from "@/hooks/useQuickAdd";
import { seedDefaultCategories } from "@/lib/seed";
import { useCategoryStore } from "@/stores/categoryStore";
import { HomePage } from "@/features/home/HomePage";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { startAutoBackup } from "@/lib/cloudBackup";

// ── Lazy-loaded screens ───────────────────────────────────────
// Only Home ships in the entry chunk. Tabs and pushed screens load on demand;
// the service worker precaches every chunk, so this still works offline.

const loadCalendar = () => import("@/features/calendar/CalendarPage");
const loadDashboard = () => import("@/features/dashboard/DashboardPage");
const loadBudget = () => import("@/features/dashboard/BudgetPage");
const loadSettings = () => import("@/features/settings/SettingsPage");
const loadRecurring = () => import("@/features/recurring/RecurringListPage");
const loadFixedExpenses = () => import("@/features/fixed-expenses/FixedExpenseListPage");
const loadFinancial = () => import("@/features/settings/FinancialSettingsPage");
const loadCategoryList = () => import("@/features/settings/CategoryListPage");
const loadDebtList = () => import("@/features/debts/DebtListPage");
const loadDebtHistory = () => import("@/features/debts/DebtHistoryPage");
const loadDebtPerson = () => import("@/features/debts/DebtPersonPage");
const loadOnboarding = () => import("@/features/onboarding/OnboardingFlow");

const CalendarPage = lazy(() => loadCalendar().then((m) => ({ default: m.CalendarPage })));
const DashboardPage = lazy(() => loadDashboard().then((m) => ({ default: m.DashboardPage })));
const BudgetPage = lazy(() => loadBudget().then((m) => ({ default: m.BudgetPage })));
const SettingsPage = lazy(() => loadSettings().then((m) => ({ default: m.SettingsPage })));
const RecurringListPage = lazy(() => loadRecurring().then((m) => ({ default: m.RecurringListPage })));
const FixedExpenseListPage = lazy(() =>
  loadFixedExpenses().then((m) => ({ default: m.FixedExpenseListPage })),
);
const FinancialSettingsPage = lazy(() =>
  loadFinancial().then((m) => ({ default: m.FinancialSettingsPage })),
);
const CategoryListPage = lazy(() => loadCategoryList().then((m) => ({ default: m.CategoryListPage })));
const DebtListPage = lazy(() => loadDebtList().then((m) => ({ default: m.DebtListPage })));
const DebtHistoryPage = lazy(() => loadDebtHistory().then((m) => ({ default: m.DebtHistoryPage })));
const DebtPersonPage = lazy(() => loadDebtPerson().then((m) => ({ default: m.DebtPersonPage })));
// First-run only — kept out of the entry chunk
const OnboardingFlow = lazy(() => loadOnboarding().then((m) => ({ default: m.OnboardingFlow })));

/**
 * Warm the lazy screen chunks once the app is idle, so the first tap on a
 * tab or settings row renders without a loading flash. Failures are ignored:
 * the real navigation retries the import (and surfaces errors) on its own.
 */
function preloadScreens() {
  const loaders = [
    loadSettings,
    loadDebtList,
    loadBudget,
    loadCalendar,
    loadRecurring,
    loadFixedExpenses,
    loadFinancial,
    loadCategoryList,
    loadDebtPerson,
    loadDebtHistory,
    loadDashboard, // largest (charts) — last
  ];
  for (const load of loaders) load().catch(() => {});
}

const screenFallback = (
  <div className="flex h-full items-center justify-center text-sm text-text-muted">
    Đang tải...
  </div>
);

import { CuteDecor } from "@/components/CuteDecor";
import { InstallBanner } from "@/components/InstallBanner";
import { InstallGuideSheet } from "@/components/InstallGuideSheet";
import { consumeOnboardingPop, shouldShowOnboarding } from "@/lib/onboarding";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { checkAndCreateFixedTransactions } from "@/hooks/useFixedExpenses";
import { useAppUpdate } from "@/hooks/useAppUpdate";
import { forgetScroll, useScrollMemory } from "@/hooks/useScrollMemory";
import { usePersonalization } from "@/hooks/usePersonalization";
import { useIOSKeyboard } from "@/hooks/useIOSKeyboard";
import { db } from "@/lib/db";
import { useAppStore } from "@/stores/appStore";
import {
  findCategoryByQuery,
  hasLaunchParams,
  parseLaunchParams,
} from "@/lib/launchParams";
import { useNotificationBridge } from "@/hooks/useNotifications";

// ── Navigation types ──────────────────────────────────────────

type Screen =
  | { id: "main"; tab: TabKey }
  | { id: "settings" }
  | { id: "recurring" }
  | { id: "fixedExpenses" }
  | { id: "financialSettings" }
  | { id: "categories" }
  | { id: "debts" }
  | { id: "debtHistory" }
  | { id: "debtPerson"; personKey: string };

/** Rendered if the intro crashes: close it so the app behaves normally. */
function OnboardingFailed() {
  useEffect(() => {
    useAppStore.getState().setOnboardingOpen(false);
  }, []);
  return null;
}

// ── App ───────────────────────────────────────────────────────

function App() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [history, setHistory] = useState<Screen[]>(() => {
    // A launch shortcut (/?tab=calendar) wins over the last-used tab
    const launchTab = parseLaunchParams(window.location.search).tab;
    if (launchTab) localStorage.setItem("active-tab", launchTab);
    const saved = localStorage.getItem("active-tab") as TabKey;
    return [{ id: "main", tab: launchTab ?? saved ?? "home" }];
  });
  const { loadCategories } = useCategoryStore();
  const quickAdd = useQuickAdd();
  const { settings } = usePersonalization();
  const onboardingOpen = useAppStore((s) => s.onboardingOpen);
  useIOSKeyboard();

  useEffect(() => {
    document.title = settings.appName;
  }, [settings.appName]);

  // Cloud backup: upload a snapshot after local changes (no-op until enabled)
  useEffect(() => startAutoBackup(db.name), []);

  // Reminders (recurring + debt due): answer the SW from any screen
  useNotificationBridge();

  // ── Service worker update detection ──
  useAppUpdate(isInitialized);

  useEffect(() => {
    const handlePopState = () => {
      // The intro owns this back step (it closes itself), or this pop just
      // removed its history entry after it closed — leave the stack alone.
      if (useAppStore.getState().onboardingOpen || consumeOnboardingPop()) return;
      setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const current = history[history.length - 1];

  // Calendar and Overview reopen on their default month / tab, so an old
  // position would point at different content — those start at the top.
  const scrollKey =
    current.id === "settings"
      ? "settings"
      : current.id === "main" && (current.tab === "home" || current.tab === "budget")
        ? current.tab
        : null;
  const screenRef = useRef<HTMLDivElement>(null);
  const { onScrollCapture, scrollToTop } = useScrollMemory(screenRef, scrollKey);

  const push = (screen: Screen) => {
    forgetScroll(screen.id); // opened fresh, not returned to
    window.history.pushState({}, "");
    setHistory((prev) => [...prev, screen]);
  };
  const pop = () => {
    if (history.length > 1) {
      window.history.back();
    }
  };

  const setTab = (tab: TabKey) => {
    // Tapping the tab you are on goes back to the top, like native apps
    if (current.id === "main" && current.tab === tab) {
      scrollToTop();
      return;
    }
    localStorage.setItem("active-tab", tab);
    setHistory((prev) => {
      const last = prev[prev.length - 1];
      if (last.id === "main")
        return [...prev.slice(0, -1), { id: "main", tab }];
      return [{ id: "main", tab }]; // reset stack when switching tabs from a deep screen
    });
  };

  useEffect(() => {
    const init = async () => {
      try {
        await seedDefaultCategories();
        await loadCategories();
        // Run idempotent fixed-expense auto-transaction check on every app open
        void checkAndCreateFixedTransactions();
        // First visit → intro. Launch shortcuts (/?add=…) skip it this time.
        // Its chunk is fetched before Home renders, so Home is never usable
        // for a moment and then covered; if it can't load, skip the intro.
        if (!hasLaunchParams(window.location.search) && (await shouldShowOnboarding())) {
          const loaded = await loadOnboarding().then(() => true, () => false);
          if (loaded) useAppStore.getState().setOnboardingOpen(true);
        }
        setIsInitialized(true);
      } catch (e) {
        setInitError((e as Error).message);
      }
    };
    void init();
  }, [loadCategories]);

  // ── Warm lazy screen chunks after first paint, when the browser is idle ──
  useEffect(() => {
    if (!isInitialized) return;
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preloadScreens, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    // Safari < 18 has no requestIdleCallback
    const id = window.setTimeout(preloadScreens, 1500);
    return () => window.clearTimeout(id);
  }, [isInitialized]);

  // ── Launch shortcuts: /?add=35000&cat=cafe, /?tab=calendar ──
  // Consumed once after init, then stripped so a reload doesn't re-trigger.
  useEffect(() => {
    if (!isInitialized) return;
    const search = window.location.search;
    if (!hasLaunchParams(search)) return;

    // ?tab is applied in the initial history state above
    const { quickAdd: launchAdd } = parseLaunchParams(search);
    window.history.replaceState(window.history.state, "", window.location.pathname);

    if (launchAdd) {
      db.categories
        .toArray()
        .then((categories) => {
          const category = launchAdd.categoryQuery
            ? findCategoryByQuery(categories, launchAdd.categoryQuery)
            : undefined;
          useAppStore
            .getState()
            .openQuickAdd(undefined, category?.id, launchAdd.amount ?? undefined);
        })
        .catch(() => {
          // Category lookup failed — still open quick-add, just without a preset
          useAppStore.getState().openQuickAdd(undefined, undefined, launchAdd.amount ?? undefined);
        });
    }
  }, [isInitialized]);

  if (initError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="text-center">
          <p className="text-danger text-lg font-semibold">Lỗi khởi tạo</p>
          <p className="text-text-muted mt-2 text-sm">{initError}</p>
        </div>
      </div>
    );
  }

  if (!isInitialized) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-text-muted text-sm">Đang tải...</p>
      </div>
    );
  }

  // Determine if bottom nav should show (only on main tab screens)
  const showBottomNav = current.id === "main";
  const activeTab = current.id === "main" ? current.tab : "home";
  const isHome = current.id === "main" && current.tab === "home";

  const renderScreen = () => {
    switch (current.id) {
      case "settings":
        return (
          <SettingsPage
            onBack={pop}
            onGoRecurring={() => push({ id: "recurring" })}
            onGoFixedExpenses={() => push({ id: "fixedExpenses" })}
            onGoFinancial={() => push({ id: "financialSettings" })}
            onGoCategories={() => push({ id: "categories" })}
            onGoDebts={() => push({ id: "debts" })}
          />
        );
      case "recurring":
        return <RecurringListPage onBack={pop} />;
      case "fixedExpenses":
        return <FixedExpenseListPage onBack={pop} />;
      case "financialSettings":
        return <FinancialSettingsPage onBack={pop} />;
      case "categories":
        return <CategoryListPage onBack={pop} />;
      case "debts":
        return (
          <DebtListPage
            onBack={pop}
            onOpenPerson={(personKey) => push({ id: "debtPerson", personKey })}
            onOpenHistory={() => push({ id: "debtHistory" })}
          />
        );
      case "debtHistory":
        return (
          <DebtHistoryPage
            onBack={pop}
            onOpenPerson={(personKey) => push({ id: "debtPerson", personKey })}
          />
        );
      case "debtPerson":
        return <DebtPersonPage personKey={current.personKey} onBack={pop} />;
      case "main":
        switch (current.tab) {
          case "home":
            return (
              <HomePage
                onNavigate={setTab}
                onSettings={() => push({ id: "settings" })}
                onOpenDebts={() => push({ id: "debts" })}
              />
            );
          case "budget":
            return <BudgetPage onSettings={() => push({ id: "settings" })} />;
          case "calendar":
            return <CalendarPage />;
          case "overview":
            return <DashboardPage />;
        }
    }
  };

  return (
    // Honour iOS "Reduce Motion": framer-motion skips transform/layout animations
    <MotionConfig reducedMotion="user">
    <div className="app-frame flex h-full flex-col">
      {/* Soft-UI layout: an accent band (.app-frame) behind the status bar,
          each screen on a rounded sheet rising over it. Home draws its own
          header on the band and its own sheet (see HomePage). */}
      <OfflineIndicator />
      {!isHome && (
        <div className="app-band relative isolate shrink-0 overflow-hidden" aria-hidden>
          <CuteDecor scene="band" />
        </div>
      )}
      <div
        ref={screenRef}
        onScrollCapture={onScrollCapture}
        className={`flex min-h-0 flex-1 flex-col ${isHome ? "" : "app-sheet overflow-hidden"} ${
          showBottomNav && !isHome ? "pb-24" : ""
        }`}
      >
        <ErrorBoundary>
          <Suspense fallback={screenFallback}>{renderScreen()}</Suspense>
        </ErrorBoundary>
      </div>

      {showBottomNav && <BottomNav active={activeTab} onTab={setTab} />}

      <QuickAddSheet quickAdd={quickAdd} />
      <InstallBanner />
      <InstallGuideSheet />
      <AnimatePresence>
        {onboardingOpen && (
          // The intro is optional: if it fails, render nothing rather than
          // taking the whole app down
          <ErrorBoundary key="onboarding" fallback={<OnboardingFailed />}>
            {/* Opaque cover: React.lazy suspends for a tick even when the chunk
                is preloaded, and Home must not show through on first run */}
            <Suspense fallback={<div className="fixed inset-0 z-[60] mx-auto max-w-[480px] bg-bg" />}>
              <OnboardingFlow />
            </Suspense>
          </ErrorBoundary>
        )}
      </AnimatePresence>
      {/* Offset by the safe area so toasts clear the Dynamic Island / notch
          in the home-screen app (the status bar overlays the page there) */}
      <Toaster
        position="top-center"
        offset={{ top: "calc(env(safe-area-inset-top) + 8px)" }}
        mobileOffset={{ top: "calc(env(safe-area-inset-top) + 8px)" }}
      />
      <SpeedInsights />
    </div>
    </MotionConfig>
  );
}

export default App;
