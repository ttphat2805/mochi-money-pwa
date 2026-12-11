import { create } from 'zustand'

interface AppState {
  quickAddOpen: boolean
  quickAddInitialDate: string | null
  quickAddInitialCategoryId: number | null
  quickAddInitialAmount: number | null
  dashboardChartMode: 'distribution' | 'trend'
  calendarSelectedDay: string | null
  /** First-run intro (features/onboarding) */
  onboardingOpen: boolean
  /** The intro was shown during this visit (the install banner stays quiet) */
  onboardingShownThisSession: boolean
  /** "Install Mochi to the home screen" sheet */
  installGuideOpen: boolean
  openQuickAdd: (date?: string, categoryId?: number, amount?: number) => void
  closeQuickAdd: () => void
  setDashboardChartMode: (mode: 'distribution' | 'trend') => void
  setCalendarSelectedDay: (day: string | null) => void
  setOnboardingOpen: (open: boolean) => void
  setInstallGuideOpen: (open: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  quickAddOpen: false,
  quickAddInitialDate: null,
  quickAddInitialCategoryId: null,
  quickAddInitialAmount: null,
  dashboardChartMode: 'distribution',
  calendarSelectedDay: null,
  onboardingOpen: false,
  onboardingShownThisSession: false,
  installGuideOpen: false,
  openQuickAdd: (date?: string, categoryId?: number, amount?: number) => set({
    quickAddOpen: true,
    quickAddInitialDate: date ?? null,
    quickAddInitialCategoryId: categoryId ?? null,
    quickAddInitialAmount: amount ?? null,
  }),
  closeQuickAdd: () => set({
    quickAddOpen: false,
    quickAddInitialDate: null,
    quickAddInitialCategoryId: null,
    quickAddInitialAmount: null,
  }),
  setDashboardChartMode: (mode) => set({ dashboardChartMode: mode }),
  setCalendarSelectedDay: (day) => set({ calendarSelectedDay: day }),
  setOnboardingOpen: (open) =>
    set(open ? { onboardingOpen: true, onboardingShownThisSession: true } : { onboardingOpen: false }),
  setInstallGuideOpen: (open) => set({ installGuideOpen: open }),
}))
