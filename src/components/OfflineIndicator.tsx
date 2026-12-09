import { useState, useEffect } from 'react'

function useOnlineStatus() {
  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return online
}

export function OfflineIndicator() {
  const online = useOnlineStatus()
  const [show, setShow] = useState(false)

  const [prevOnline, setPrevOnline] = useState(online)

  if (online !== prevOnline) {
    setPrevOnline(online)
    if (!online) {
      setShow(true)
    }
  }

  useEffect(() => {
    if (online && show) {
      const t = setTimeout(() => setShow(false), 1500)
      return () => clearTimeout(t)
    }
  }, [online, show])

  if (!show) return null

  return (
    <div
      className="fixed inset-x-0 z-[100] flex items-center justify-center py-1.5 text-[12px] font-medium transition-all"
      style={{
        top: 'env(safe-area-inset-top, 0px)',
        backgroundColor: online ? 'var(--color-success)' : 'var(--color-surface2)',
        color: online ? '#FFFFFF' : 'var(--color-text)',
      }}
    >
      {online
        ? '✓ Đã kết nối lại'
        : 'Đang offline · Dữ liệu đã lưu trên thiết bị'}
    </div>
  )
}
