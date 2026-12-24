import { useEffect, useState } from 'react'
import { getTodayString } from '@/lib/utils'

/** Today as 'YYYY-MM-DD', refreshed when the app returns to the foreground (midnight rollover). */
export function useToday(): string {
  const [today, setToday] = useState(getTodayString)

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setToday(getTodayString())
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return today
}
