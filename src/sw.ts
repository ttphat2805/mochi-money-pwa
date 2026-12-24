/// <reference lib="webworker" />
// ── Mochi Custom Service Worker ─────────────────────────────────
// Uses injectManifest mode — Workbox injects precache manifest here.
// Handles: precaching, offline, notification scheduling, notification click.

import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'

declare let self: ServiceWorkerGlobalScope & typeof globalThis


// Workbox precaching — __WB_MANIFEST is injected by vite-plugin-pwa
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

// ── App update ─────────────────────────────────────────────────
// Sent when the user taps "Cập nhật" (see hooks/useAppUpdate.ts)

self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting()
})

// ── Notification click → open / focus app ──────────────────────

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        const appClient = clients.find((c) => c.url.includes(self.location.origin))
        if (appClient) return appClient.focus()
        return self.clients.openWindow('/')
      }),
  )
})

// ── Periodic check via setInterval ────────────────────────────
// Interval active while SW is alive (typically while app is open
// or for a window after install). For a personal budget app this
// is good enough — notification fires when user has app backgrounded.

let checkInterval: ReturnType<typeof setInterval> | null = null

function startScheduleLoop() {
  if (checkInterval) return // already running
  // Check every minute
  checkInterval = setInterval(() => {
    void requestDataAndCheck()
  }, 60 * 1000)
  // Also check immediately
  void requestDataAndCheck()
}

async function requestDataAndCheck() {
  const clients = await self.clients.matchAll({ type: 'window' })
  for (const client of clients) {
    client.postMessage({ type: 'GET_NOTIFICATION_DATA' })
  }
}

// ── Message handler ────────────────────────────────────────────

self.addEventListener('message', (event) => {
  const data = event.data as Record<string, unknown> | null
  if (!data) return

  // App tells SW to start the schedule loop
  if (data.type === 'SCHEDULE_NOTIFICATION') {
    startScheduleLoop()
  }

  // App sends back notification data
  if (data.type === 'NOTIFICATION_DATA') {
    const { enabled, hour, recurringCount, lastNotifiedDate, today: appToday } = data as {
      enabled: boolean
      hour: number
      recurringCount: number
      lastNotifiedDate: string
      today?: string
    }

    if (!enabled) return
    if (!recurringCount || recurringCount === 0) return

    const now = new Date()
    // Prefer the app's local date: toISOString() is UTC, which before 7:00
    // in Vietnam is still "yesterday" and broke the once-per-day check.
    const today = appToday ?? now.toISOString().split('T')[0]

    if (lastNotifiedDate === today) return    // already sent today
    if (now.getHours() < hour) return         // not time yet

    // Show the notification
    const body =
      recurringCount === 1
        ? 'Có 1 khoản lặp lại cần xác nhận hôm nay'
        : `Có ${recurringCount} khoản lặp lại cần xác nhận hôm nay`

    void self.registration.showNotification('Mochi 🍡', {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: 'mochi-daily',   // replaces previous — no spam
      data: { url: '/' },
    })

    // Tell app to save today as last-notified
    void self.clients.matchAll({ type: 'window' }).then((clients) => {
      for (const client of clients) {
        client.postMessage({ type: 'NOTIFICATION_SENT', date: today })
      }
    })
  }
})

// ── Debt due reminder ──────────────────────────────────────────
// The app answers GET_NOTIFICATION_DATA with a second message carrying
// overdue / due-today debt counts. At most one debt notification per day.

self.addEventListener('message', (event) => {
  const data = event.data as Record<string, unknown> | null
  if (!data || data.type !== 'DEBT_NOTIFICATION_DATA') return

  const { hour, today, lastNotifiedDate, overdue, dueToday, names } = data as {
    hour: number
    today: string // app-side 'YYYY-MM-DD' (Asia/Ho_Chi_Minh)
    lastNotifiedDate: string
    overdue: number
    dueToday: number
    names: string[]
  }

  if (!overdue && !dueToday) return
  if (lastNotifiedDate === today) return
  if (new Date().getHours() < hour) return

  const parts = [
    overdue ? `${overdue} khoản quá hạn` : '',
    dueToday ? `${dueToday} khoản đến hạn hôm nay` : '',
  ].filter(Boolean)
  const who = names.length ? ` · ${names.join(', ')}` : ''

  void self.registration.showNotification('Sổ nợ 🤝', {
    body: `${parts.join(', ')}${who}`,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: 'mochi-debt', // replaces previous — no spam
    data: { url: '/' },
  })

  void self.clients.matchAll({ type: 'window' }).then((clients) => {
    for (const client of clients) {
      client.postMessage({ type: 'DEBT_NOTIFICATION_SENT', date: today })
    }
  })
})

// Start schedule loop when SW activates (e.g. after background install)
self.addEventListener('activate', () => {
  startScheduleLoop()
})
