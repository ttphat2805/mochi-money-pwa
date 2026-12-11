import { useState, type ReactNode } from 'react'
import {
  BellRing,
  Check,
  Compass,
  Copy,
  Ellipsis,
  EllipsisVertical,
  MonitorDown,
  Share,
  ShieldCheck,
  SquarePlus,
  WifiOff,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { useInstallPrompt } from '@/hooks/useInstallPrompt'
import { triggerHaptic } from '@/lib/haptic'
import { trackEvent } from '@/lib/analytics'
import { detectDesktopBrowser, inAppBrowserName, requestPersistentStorage } from '@/lib/pwaInstall'
import { cn } from '@/lib/utils'

// ── Building blocks ───────────────────────────────────────────

function Benefit({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1.5 rounded-2xl bg-surface px-2 py-3 text-center">
      <span className="text-accent-dark">{icon}</span>
      <span className="text-[11px] font-medium leading-tight text-text">{label}</span>
    </div>
  )
}

function Step({ n, children, icon }: { n: number; children: ReactNode; icon?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-[13px] font-bold text-on-accent">
        {n}
      </span>
      <span className="flex-1 text-[13px] leading-snug text-text">{children}</span>
      {icon && (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-fill text-accent-dark">
          {icon}
        </span>
      )}
    </li>
  )
}

/** Inline "button name" chip, e.g. «Chia sẻ». */
function Ui({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-text">{children}</strong>
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl bg-accent-bg px-3 py-2.5 text-[12px] leading-snug text-text-muted">{children}</p>
  )
}

const IOS_DATA_NOTE = (
  <Note>
    💡 Trên iPhone, dữ liệu trong Safari và trong app cài đặt là <Ui>riêng biệt</Ui>. Nên cài trước rồi
    mới ghi chi tiêu. Nếu đã ghi ở Safari: bật <Ui>Sao lưu tự động</Ui> trong Cài đặt, rồi chọn{' '}
    <Ui>Khôi phục</Ui> trong app (hoặc Xuất / Nhập dữ liệu).
  </Note>
)

// ── Platform variants ─────────────────────────────────────────

function IOSSafariSteps() {
  return (
    <>
      <ol className="flex flex-col gap-2">
        <Step n={1} icon={<Share size={18} />}>
          Nhấn nút <Ui>Chia sẻ</Ui> trên thanh công cụ Safari (nếu không thấy, nhấn <Ui>•••</Ui> trước)
        </Step>
        <Step n={2} icon={<SquarePlus size={18} />}>
          Kéo xuống, chọn <Ui>Thêm vào MH chính</Ui>
        </Step>
        <Step n={3} icon={<Check size={18} />}>
          Nhấn <Ui>Thêm</Ui> ở góc trên bên phải
        </Step>
      </ol>
      {IOS_DATA_NOTE}
    </>
  )
}

function IOSOtherSteps() {
  return (
    <>
      <ol className="flex flex-col gap-2">
        <Step n={1} icon={<Share size={18} />}>
          Nhấn nút <Ui>Chia sẻ</Ui> trên thanh địa chỉ
        </Step>
        <Step n={2} icon={<SquarePlus size={18} />}>
          Chọn <Ui>Thêm vào MH chính</Ui>
        </Step>
        <Step n={3} icon={<Check size={18} />}>
          Nhấn <Ui>Thêm</Ui> để hoàn tất
        </Step>
      </ol>
      <Note>Không thấy mục này? Mở trang bằng <Ui>Safari</Ui> rồi làm lại.</Note>
      {IOS_DATA_NOTE}
    </>
  )
}

function InAppSteps() {
  const [copied, setCopied] = useState(false)
  const appName = inAppBrowserName()

  const copyLink = async () => {
    triggerHaptic('light')
    try {
      await navigator.clipboard.writeText(window.location.origin)
      setCopied(true)
      toast.success('Đã sao chép liên kết')
    } catch {
      toast.error('Không sao chép được — hãy dùng menu ••• để mở trình duyệt')
    }
  }

  return (
    <>
      <Note>
        Bạn đang mở Mochi bên trong <Ui>{appName}</Ui>, nơi không cài được app. Hãy mở bằng trình duyệt
        (Safari / Chrome) trước.
      </Note>
      <ol className="flex flex-col gap-2">
        <Step n={1} icon={<Ellipsis size={18} />}>
          Nhấn <Ui>•••</Ui> ở góc màn hình
        </Step>
        <Step n={2} icon={<Compass size={18} />}>
          Chọn <Ui>Mở bằng trình duyệt</Ui> (hoặc «Mở trong Safari / Chrome»)
        </Step>
      </ol>
      <button
        type="button"
        onClick={() => void copyLink()}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-fill text-[13px] font-semibold text-text active:scale-[0.98]"
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
        {copied ? 'Đã sao chép' : 'Sao chép liên kết'}
      </button>
    </>
  )
}

function ManualChromiumSteps({ desktop }: { desktop: boolean }) {
  if (desktop) {
    const browser = detectDesktopBrowser(navigator.userAgent)
    if (browser === 'firefox') {
      return (
        <Note>
          Firefox trên máy tính chưa hỗ trợ cài web app. Hãy mở Mochi bằng <Ui>Chrome</Ui> hoặc{' '}
          <Ui>Edge</Ui>, hoặc cài trên điện thoại.
        </Note>
      )
    }
    if (browser === 'safari') {
      return (
        <ol className="flex flex-col gap-2">
          <Step n={1} icon={<Share size={18} />}>
            Trên thanh menu, chọn <Ui>Tệp</Ui> (hoặc nút <Ui>Chia sẻ</Ui>)
          </Step>
          <Step n={2} icon={<Check size={18} />}>
            Chọn <Ui>Thêm vào Dock</Ui>, rồi nhấn <Ui>Thêm</Ui>
          </Step>
        </ol>
      )
    }
    return (
      <ol className="flex flex-col gap-2">
        <Step n={1} icon={<MonitorDown size={18} />}>
          Nhấn biểu tượng <Ui>Cài đặt</Ui> ở cuối thanh địa chỉ
        </Step>
        <Step n={2} icon={<Check size={18} />}>
          Chọn <Ui>Cài đặt</Ui> để xác nhận
        </Step>
      </ol>
    )
  }
  return (
    <ol className="flex flex-col gap-2">
      <Step n={1} icon={<EllipsisVertical size={18} />}>
        Nhấn nút menu <Ui>⋮</Ui> của trình duyệt
      </Step>
      <Step n={2} icon={<SquarePlus size={18} />}>
        Chọn <Ui>Cài đặt ứng dụng</Ui> hoặc <Ui>Thêm vào màn hình chính</Ui>
      </Step>
      <Step n={3} icon={<Check size={18} />}>
        Nhấn <Ui>Cài đặt</Ui> để xác nhận
      </Step>
    </ol>
  )
}

// ── Main component ────────────────────────────────────────────

interface InstallGuideProps {
  /** Where the guide is shown, for analytics */
  source: 'onboarding' | 'sheet'
  /** Called after the native install dialog was accepted */
  onInstalled?: () => void
  /** Show the three benefit tiles (hidden where the caller already sells it) */
  showBenefits?: boolean
  className?: string
}

/**
 * "Add Mochi to the home screen" — benefits + instructions for the current
 * browser. Uses the native install dialog where the browser offers one
 * (Android / desktop Chromium), step-by-step instructions everywhere else.
 */
export function InstallGuide({ source, onInstalled, showBenefits = true, className }: InstallGuideProps) {
  const { platform, canPrompt, justInstalled, promptInstall } = useInstallPrompt()
  const [busy, setBusy] = useState(false)

  const install = async () => {
    triggerHaptic('medium')
    setBusy(true)
    const outcome = await promptInstall()
    setBusy(false)
    trackEvent('install_prompt', { outcome, source })
    if (outcome === 'accepted') {
      triggerHaptic('success')
      void requestPersistentStorage()
      toast.success('Đã cài Mochi lên máy 🎉')
      onInstalled?.()
    }
  }

  if (platform === 'installed' || justInstalled) {
    return (
      <div className={cn('flex flex-col items-center gap-2 rounded-2xl bg-success-bg px-4 py-5 text-center', className)}>
        <Check size={28} className="text-success" />
        <p className="text-[14px] font-semibold text-text">Mochi đã được cài trên máy</p>
        <p className="text-[12px] text-text-muted">Mở Mochi từ màn hình chính để dùng như một app.</p>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {showBenefits && (
        <div className="flex gap-2">
          <Benefit icon={<Zap size={18} />} label="Mở nhanh như app" />
          <Benefit icon={<WifiOff size={18} />} label="Dùng cả khi offline" />
          {platform === 'ios-safari' || platform === 'ios-other' ? (
            <Benefit icon={<BellRing size={18} />} label="Nhận nhắc nhở" />
          ) : (
            <Benefit icon={<ShieldCheck size={18} />} label="Dữ liệu bền hơn" />
          )}
        </div>
      )}

      {canPrompt ? (
        <button
          type="button"
          onClick={() => void install()}
          disabled={busy}
          className="h-12 w-full rounded-xl bg-accent text-[14px] font-semibold text-on-accent transition-all active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? 'Đang mở…' : 'Cài Mochi lên máy'}
        </button>
      ) : platform === 'ios-safari' ? (
        <IOSSafariSteps />
      ) : platform === 'ios-other' ? (
        <IOSOtherSteps />
      ) : platform === 'in-app' ? (
        <InAppSteps />
      ) : (
        <ManualChromiumSteps desktop={platform === 'desktop'} />
      )}
    </div>
  )
}
