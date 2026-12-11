import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import {
  BarChart2,
  CalendarDays,
  ChevronLeft,
  Coffee,
  Download,
  Fuel,
  Lock,
  Plus,
  Utensils,
  Wallet,
  WifiOff,
} from 'lucide-react'
import { InstallGuide } from '@/components/InstallGuide'
import { trackEvent } from '@/lib/analytics'
import { MochiMascot } from '@/components/MochiMascot'
import { useInstallPrompt } from '@/hooks/useInstallPrompt'
import { triggerHaptic } from '@/lib/haptic'
import {
  markOnboardingDone,
  popOnboardingHistoryEntry,
  slideOrder,
  type SlideId,
} from '@/lib/onboarding'
import { requestPersistentStorage } from '@/lib/pwaInstall'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/stores/appStore'

// ── Slide content ─────────────────────────────────────────────

function FeatureRow({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 text-left">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-bg text-accent-dark">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-text">{title}</span>
        <span className="block text-[12px] leading-snug text-text-muted">{text}</span>
      </span>
    </li>
  )
}

function QuickAddDemo() {
  return (
    <div className="relative mx-auto w-full max-w-[280px] rounded-3xl border border-border bg-card p-4 shadow-sm">
      <p className="text-center text-[11px] font-medium uppercase tracking-[1px] text-text-hint">Hôm nay</p>
      <p className="mt-1 text-center text-[32px] font-bold tabular-nums text-text">35.000 đ</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {(
          [
            [Coffee, 'Cafe'],
            [Utensils, 'Ăn uống'],
            [Fuel, 'Xăng xe'],
          ] as const
        ).map(([Icon, label], i) => (
          <span
            key={label}
            className={cn(
              'flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-medium',
              i === 0 ? 'bg-accent-bg text-accent-dark ring-1 ring-accent' : 'bg-fill text-text-muted',
            )}
          >
            <Icon size={18} />
            {label}
          </span>
        ))}
      </div>
      <span className="absolute -bottom-5 left-1/2 flex size-11 -translate-x-1/2 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg">
        <Plus size={22} strokeWidth={2.5} />
      </span>
    </div>
  )
}

interface SlideSpec {
  title: string
  text: string
  art: ReactNode
}

function slideSpec(id: SlideId): SlideSpec {
  switch (id) {
    case 'welcome':
      return {
        title: 'Chào bạn, mình là Mochi!',
        text: 'Mình giúp bạn ghi chi tiêu trong vài giây và biết tiền mỗi tháng đi đâu.',
        art: <MochiMascot size={168} />,
      }
    case 'install':
      return {
        title: 'Cài Mochi lên màn hình chính',
        text: 'Mở như app thật, dùng được cả khi mất mạng. Miễn phí, không cần App Store.',
        art: <MochiMascot size={96} />,
      }
    case 'quickAdd':
      return {
        title: 'Ghi một khoản trong 3 giây',
        text: 'Nhấn nút + ở giữa thanh dưới, gõ số tiền, chọn danh mục — xong. Lỡ tay thì vuốt để xoá.',
        art: <QuickAddDemo />,
      }
    case 'insights':
      return {
        title: 'Biết tiền đi đâu',
        text: 'Mochi tự tổng hợp mọi thứ bạn ghi.',
        art: (
          <ul className="mx-auto flex w-full max-w-[320px] flex-col gap-2">
            <FeatureRow icon={<Wallet size={20} />} title="Ngân sách" text="Đặt hạn mức theo danh mục, Mochi nhắc khi sắp vượt" />
            <FeatureRow icon={<CalendarDays size={20} />} title="Lịch" text="Xem ngày nào tiêu nhiều, giữ chuỗi ngày ghi đều" />
            <FeatureRow icon={<BarChart2 size={20} />} title="Tổng quan" text="Biểu đồ theo tháng và so sánh từng danh mục" />
          </ul>
        ),
      }
    case 'privacy':
      return {
        title: 'Dữ liệu là của riêng bạn',
        text: 'Không tài khoản, không quảng cáo. Dữ liệu nằm trên máy bạn, chỉ lên cloud khi bạn bật sao lưu.',
        art: (
          <ul className="mx-auto flex w-full max-w-[320px] flex-col gap-2">
            <FeatureRow icon={<Lock size={20} />} title="Lưu ngay trên máy" text="Chỉ bạn xem được chi tiêu của mình" />
            <FeatureRow icon={<WifiOff size={20} />} title="Chạy offline" text="Ghi chi tiêu cả khi không có mạng" />
            <FeatureRow
              icon={<Download size={20} />}
              title="Nhớ sao lưu"
              text="Bật Sao lưu tự động trong Cài đặt — đổi máy chỉ cần Face ID là lấy lại"
            />
          </ul>
        ),
      }
  }
}

// ── Flow ──────────────────────────────────────────────────────

const SWIPE_THRESHOLD = 60

/** Full-screen first-run intro. Mounted by App when `onboardingOpen` is set. */
export function OnboardingFlow() {
  const setOpen = useAppStore((s) => s.setOnboardingOpen)
  const openQuickAdd = useAppStore((s) => s.openQuickAdd)
  const { platform } = useInstallPrompt()
  const slides = useMemo(() => slideOrder(platform), [platform])
  const [[index, direction], setPage] = useState<[number, number]>([0, 0])
  const dialogRef = useRef<HTMLDivElement>(null)

  const id = slides[index]
  const spec = slideSpec(id)
  const isLast = index === slides.length - 1

  const go = (next: number) => {
    if (next < 0 || next >= slides.length || next === index) return
    triggerHaptic('light')
    setPage([next, next > index ? 1 : -1])
  }

  // One history entry for the intro: Android back / back-swipe closes it.
  // App's popstate handler leaves the screen stack alone while it is open.
  const pushedHistory = useRef(false)
  // The overlay stays mounted during its exit animation — finish only once
  const closed = useRef(false)

  const finish = (action: 'start_adding' | 'explore' | 'skip', viaBack = false) => {
    if (closed.current) return
    closed.current = true
    const startAdding = action === 'start_adding'
    triggerHaptic(startAdding ? 'success' : 'light')
    trackEvent('onboarding_finished', { action, step: index + 1, platform })
    markOnboardingDone()
    void requestPersistentStorage()
    setOpen(false)
    // Closed by a button: drop the history entry pushed on open
    if (!viaBack && pushedHistory.current) popOnboardingHistoryEntry()
    if (startAdding) openQuickAdd()
  }

  useEffect(() => {
    if (pushedHistory.current) return // StrictMode re-runs mount effects
    pushedHistory.current = true
    window.history.pushState({ overlay: 'onboarding' }, '')
  }, [])

  useEffect(() => {
    const onPop = () => finish('skip', true)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  })

  // Keyboard: ← / → to move, Esc to skip
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1)
      else if (e.key === 'ArrowLeft') go(index - 1)
      else if (e.key === 'Escape') finish('skip')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Move focus into the dialog so screen readers start at the intro
  useEffect(() => {
    dialogRef.current?.focus({ preventScroll: true })
  }, [])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -SWIPE_THRESHOLD) go(index + 1)
    else if (info.offset.x > SWIPE_THRESHOLD) go(index - 1)
  }

  const primaryLabel = isLast ? 'Ghi khoản chi đầu tiên' : id === 'install' ? 'Để sau, tiếp tục' : 'Tiếp tục'

  return (
    <motion.div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] mx-auto flex max-w-[480px] flex-col bg-bg outline-none"
    >
      {/* Top bar: back + skip */}
      <div className="safe-top shrink-0" />
      <div className="flex h-12 shrink-0 items-center justify-between px-3">
        <button
          type="button"
          onClick={() => go(index - 1)}
          aria-label="Quay lại"
          className={cn(
            'flex size-11 items-center justify-center rounded-full text-text-muted active:bg-fill',
            index === 0 && 'invisible',
          )}
        >
          <ChevronLeft size={22} />
        </button>
        {!isLast && (
          <button
            type="button"
            onClick={() => finish('skip')}
            className="rounded-full px-4 text-[13px] font-semibold text-text-muted active:bg-fill"
          >
            Bỏ qua
          </button>
        )}
      </div>

      {/* Slide */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={id}
            custom={direction}
            variants={{
              enter: (d: number) => ({ x: d >= 0 ? 80 : -80, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d >= 0 ? -80 : 80, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            dragDirectionLock
            onDragEnd={onDragEnd}
            className="absolute inset-0 flex flex-col overflow-y-auto px-6 pb-4"
          >
            <div className={cn('flex justify-center', id === 'install' ? 'pt-2' : 'flex-1 items-center pt-4')}>
              {spec.art}
            </div>
            <div className={cn('text-center', id === 'install' ? 'mt-3' : 'mt-8')}>
              <h1 id="onboarding-title" className="text-[22px] font-bold leading-tight text-text">
                {spec.title}
              </h1>
              <p className="mx-auto mt-2 max-w-[320px] text-[14px] leading-relaxed text-text-muted">{spec.text}</p>
            </div>
            {id === 'install' && <InstallGuide
                source="onboarding"
                className="mt-5"
                showBenefits={false}
                onInstalled={() => (isLast ? finish('explore') : go(index + 1))}
              />}
            {id !== 'install' && <div className="h-6 shrink-0" />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Dots + actions */}
      <div className="safe-bottom shrink-0 px-6 pt-3">
        <div className="mb-4 flex justify-center gap-1.5" aria-hidden>
          {slides.map((s, i) => (
            <span
              key={s}
              className={cn(
                'h-1.5 rounded-full transition-all duration-300',
                i === index ? 'w-6 bg-accent' : 'w-1.5 bg-fill-strong',
              )}
            />
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          Bước {index + 1} trên {slides.length}
        </p>
        <button
          type="button"
          onClick={() => (isLast ? finish('start_adding') : go(index + 1))}
          className={cn(
            'h-12 w-full rounded-xl text-[15px] font-semibold transition-all active:scale-[0.98]',
            id === 'install' && !isLast
              ? 'border border-border bg-fill text-text'
              : 'bg-accent text-on-accent',
          )}
        >
          {primaryLabel}
        </button>
        {isLast && (
          <button
            type="button"
            onClick={() => finish('explore')}
            className="mt-1 h-11 w-full text-[13px] font-semibold text-text-muted"
          >
            Khám phá app trước
          </button>
        )}
      </div>
    </motion.div>
  )
}
