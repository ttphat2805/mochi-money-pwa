import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCloudBackup } from '@/hooks/useCloudBackup'
import { isPasskeySupported } from '@/lib/cloudBackup'
import { db } from '@/lib/db'

const SNOOZE_KEY = 'backup-nudge-snoozed-until'
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000
/** Ask once there is something worth losing, not on day one */
const MIN_TRANSACTIONS = 10

function readSnoozed(): boolean {
  try {
    return Number(localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now()
  } catch {
    return false
  }
}

/**
 * Data lives only on this phone, so Home offers to turn on backup. Also speaks
 * up when backup is on but has stopped because the session expired.
 */
export function useBackupNudge() {
  const { state, busy, enable, reauth } = useCloudBackup()
  const [snoozed, setSnoozed] = useState(readSnoozed)
  const hasData = useLiveQuery(
    async () => (await db.transactions.count()) >= MIN_TRANSACTIONS || (await db.debts.count()) > 0,
    [],
    false,
  )

  const stopped = state.enabled && !!state.needsReauth
  const visible = isPasskeySupported() && !snoozed && hasData && (!state.enabled || stopped)

  const snooze = () => {
    setSnoozed(true)
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS))
    } catch {
      // Storage full / private mode: hidden for this session only
    }
  }

  return { visible, stopped, busy: busy !== null, snooze, run: () => void (stopped ? reauth() : enable()) }
}
