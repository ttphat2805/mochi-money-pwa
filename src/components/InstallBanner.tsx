import { useState, useEffect } from 'react'
import { Smartphone } from 'lucide-react'
import { CloseButton } from '@/components/CloseButton'

function isIOS(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

function isStandalone(): boolean {
  return (
    (navigator as unknown as { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  )
}

function shouldShowBanner(): boolean {
  if (isStandalone()) return false
  if (!isIOS()) return false
  if (localStorage.getItem('install-banner-dismissed')) return false
  return true
}

export function InstallBanner() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!shouldShowBanner()) return
    const timer = setTimeout(() => setVisible(true), 3000)
    return () => clearTimeout(timer)
  }, [])

  const dismiss = () => {
    localStorage.setItem('install-banner-dismissed', '1')
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div
      className="fixed left-4 right-4 z-40"
      style={{
        bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))',
        animation: 'slideUp 0.3s ease-out',
      }}
    >
      <div
        className="flex items-start gap-3 rounded-2xl p-4 border border-border"
        style={{ backgroundColor: 'var(--color-surface2)' }}
      >
        <Smartphone size={22} className="text-accent-dark shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-text mb-0.5">
            Cài Mochi lên màn hình chính
          </p>
          <p className="text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
            Nhấn <strong className="text-text">Chia sẻ</strong> →{' '}
            <strong className="text-text">Thêm vào màn hình chính</strong>{' '}
            để dùng offline
          </p>
        </div>
        <CloseButton onClick={dismiss} size="sm" />
      </div>
    </div>
  )
}
