/**
 * Cloud backup with passkeys (Face ID / Touch ID) — no account, no password.
 *
 * Data stays local-first in IndexedDB. When enabled, a snapshot (the same
 * JSON as "Xuất dữ liệu") is uploaded to /api/backup after changes. The
 * passkey lives in iCloud Keychain, so after deleting the app or switching
 * phones, signing in with it brings the latest snapshot back.
 *
 * The session token is kept in localStorage — which is wiped together with
 * the app on iOS, exactly when the passkey is needed again.
 */
import Dexie from 'dexie'
import { buildBackupData, restoreBackup, validateBackup, type BackupData } from './backup'

// ── Local state ──────────────────────────────────────────────

const STORAGE_KEY = 'cloud-backup'
const CHANGE_EVENT = 'cloud-backup-change'
/** Wait for typing bursts to settle before uploading */
export const UPLOAD_DEBOUNCE_MS = 15_000

export interface CloudBackupState {
  enabled: boolean
  token?: string
  /** Token rejected / expired — one Face ID tap resumes backups */
  needsReauth?: boolean
  lastBackupAt?: string
  /** Local changes not uploaded yet */
  dirty?: boolean
  lastError?: string
  uploading?: boolean
}

const OFF: CloudBackupState = { enabled: false }
let cached: CloudBackupState | null = null

export function getCloudState(): CloudBackupState {
  if (cached) return cached
  try {
    cached = { ...OFF, ...(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as CloudBackupState | null) }
  } catch {
    cached = OFF
  }
  return cached
}

function setCloudState(patch: Partial<CloudBackupState> | null) {
  cached = patch === null ? OFF : { ...getCloudState(), ...patch }
  // `uploading` is runtime-only
  const persisted: CloudBackupState = { ...cached }
  delete persisted.uploading
  if (patch === null) localStorage.removeItem(STORAGE_KEY)
  else localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted))
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function subscribeCloudState(cb: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, cb)
  return () => window.removeEventListener(CHANGE_EVENT, cb)
}

export function isPasskeySupported(): boolean {
  return typeof window !== 'undefined' && typeof window.PublicKeyCredential === 'function'
}

// ── Errors ───────────────────────────────────────────────────

export class CloudBackupError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

/** The user closed the Face ID sheet — not worth an error toast. */
export function isUserCancel(err: unknown): boolean {
  return err instanceof Error && (err.name === 'NotAllowedError' || err.name === 'AbortError')
}

const MESSAGES: Record<string, string> = {
  unknown_passkey: 'Không tìm thấy bản sao lưu cho passkey này',
  challenge_expired: 'Hết thời gian xác thực, thử lại nhé',
  verification_failed: 'Xác thực passkey thất bại',
  too_large: 'Dữ liệu quá lớn để sao lưu',
  unauthorized: 'Phiên đã hết hạn, cần xác thực lại',
  server_error: 'Máy chủ đang lỗi, thử lại sau',
}

async function api<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init
  let res: Response
  try {
    res = await fetch(path, {
      ...rest,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    })
  } catch {
    throw new CloudBackupError('offline', 'Không có kết nối mạng')
  }
  if (res.status === 204) return undefined as T
  const body = (await res.json().catch(() => ({}))) as { error?: string } & T
  if (!res.ok) {
    const code = body.error ?? `http_${res.status}`
    throw new CloudBackupError(code, MESSAGES[code] ?? 'Sao lưu đám mây đang lỗi')
  }
  return body
}

// ── Passkey ceremonies ───────────────────────────────────────
// The browser helper is imported on demand to keep it out of the main bundle.

interface SessionResult { token: string; expiresAt: number }

async function registerPasskey(): Promise<SessionResult> {
  const { startRegistration } = await import('@simplewebauthn/browser')
  const { challengeId, options } = await api<{ challengeId: string; options: Parameters<typeof startRegistration>[0]['optionsJSON'] }>(
    '/api/auth', { method: 'POST', body: JSON.stringify({ action: 'register-options' }) },
  )
  const response = await startRegistration({ optionsJSON: options })
  return api<SessionResult>('/api/auth', {
    method: 'POST', body: JSON.stringify({ action: 'register-verify', challengeId, response }),
  })
}

async function signInWithPasskey(): Promise<SessionResult> {
  const { startAuthentication } = await import('@simplewebauthn/browser')
  const { challengeId, options } = await api<{ challengeId: string; options: Parameters<typeof startAuthentication>[0]['optionsJSON'] }>(
    '/api/auth', { method: 'POST', body: JSON.stringify({ action: 'login-options' }) },
  )
  const response = await startAuthentication({ optionsJSON: options })
  return api<SessionResult>('/api/auth', {
    method: 'POST', body: JSON.stringify({ action: 'login-verify', challengeId, response }),
  })
}

// ── Public actions ───────────────────────────────────────────

/** Create a new passkey and upload the current data right away. */
export async function enableCloudBackup(): Promise<void> {
  const { token } = await registerPasskey()
  setCloudState({ enabled: true, token, needsReauth: false, dirty: true, lastError: undefined })
  await uploadNow()
}

/** Face ID again after the session expired; then flush pending changes. */
export async function reauthenticate(): Promise<void> {
  const { token } = await signInWithPasskey()
  setCloudState({ token, needsReauth: false, lastError: undefined })
  await uploadNow()
}

export interface CloudSnapshot {
  createdAt: string
  transactionCount: number
  backup: BackupData
  /** Session for the account the passkey belongs to */
  token: string
}

/**
 * Sign in with an existing passkey and download its newest snapshot.
 * Nothing is stored until `applyCloudSnapshot` — declining a restore must not
 * arm auto-backup, or this device's (empty) data would become the newest copy.
 */
export async function fetchCloudSnapshot(): Promise<CloudSnapshot | null> {
  const state = getCloudState()
  // Already signed in on this device: skip Face ID
  const token = state.enabled && state.token && !state.needsReauth ? state.token : (await signInWithPasskey()).token
  try {
    const res = await api<{ createdAt: string; transactionCount: number; data: string }>('/api/backup', { token })
    const backup = JSON.parse(res.data) as unknown
    if (!validateBackup(backup).valid) throw new CloudBackupError('invalid_backup', 'Bản sao lưu bị hỏng')
    return { createdAt: res.createdAt, transactionCount: res.transactionCount, backup: backup as BackupData, token }
  } catch (err) {
    if (err instanceof CloudBackupError && err.code === 'no_backup') return null
    throw err
  }
}

/** Replace local data with the snapshot and keep backing up to that account. */
export async function applyCloudSnapshot(snapshot: CloudSnapshot): Promise<void> {
  await restoreBackup(snapshot.backup, 'replace')
  // The restore itself marks the db as changed — the snapshot IS the cloud copy
  setCloudState({
    enabled: true, token: snapshot.token, needsReauth: false,
    dirty: false, lastBackupAt: snapshot.createdAt, lastError: undefined,
  })
  ignoreMutationsUntil = Date.now() + 2000
}

/** Stop backing up from this device. Cloud copies are kept. */
export function disableCloudBackup(): void {
  cancelScheduledUpload()
  setCloudState(null)
}

/** Delete every snapshot and the passkey record on the server, then turn off. */
export async function deleteCloudData(): Promise<void> {
  const { token } = getCloudState()
  if (token) await api('/api/backup', { method: 'DELETE', token })
  disableCloudBackup()
}

// ── Upload ───────────────────────────────────────────────────

let inFlight: Promise<void> | null = null

export function uploadNow(): Promise<void> {
  inFlight ??= doUpload().finally(() => {
    inFlight = null
  })
  return inFlight
}

async function doUpload(): Promise<void> {
  const state = getCloudState()
  if (!state.enabled || !state.token || state.needsReauth) return
  cancelScheduledUpload()
  setCloudState({ uploading: true })
  try {
    const body = JSON.stringify(await buildBackupData())
    const res = await api<{ createdAt: string; token: string }>('/api/backup', { method: 'PUT', token: state.token, body })
    setCloudState({ token: res.token, lastBackupAt: res.createdAt, dirty: false, lastError: undefined, uploading: false })
  } catch (err) {
    const code = err instanceof CloudBackupError ? err.code : 'unknown'
    setCloudState({
      uploading: false,
      needsReauth: code === 'unauthorized' ? true : undefined,
      lastError: err instanceof Error ? err.message : 'Sao lưu thất bại',
    })
    throw err
  }
}

// ── Auto backup ──────────────────────────────────────────────

let timer: ReturnType<typeof setTimeout> | null = null
let ignoreMutationsUntil = 0

function cancelScheduledUpload() {
  if (timer) clearTimeout(timer)
  timer = null
}

function scheduleUpload(delay = UPLOAD_DEBOUNCE_MS) {
  cancelScheduledUpload()
  timer = setTimeout(() => {
    timer = null
    if (navigator.onLine) uploadNow().catch(() => {}) // state carries the error
  }, delay)
}

/** Flush pending changes now (app hidden, back online, startup). */
function flushIfDirty() {
  const s = getCloudState()
  if (s.enabled && s.dirty && !s.needsReauth && navigator.onLine) uploadNow().catch(() => {})
}

/**
 * Watch IndexedDB writes (Dexie's `storagemutated`, fired for this tab's own
 * writes too) and upload a snapshot once changes settle. Returns a cleanup.
 */
export function startAutoBackup(dbName: string): () => void {
  const prefix = `idb://${dbName}/`
  const onMutated = (parts: Record<string, unknown>) => {
    if (!getCloudState().enabled || Date.now() < ignoreMutationsUntil) return
    if (!Object.keys(parts).some((k) => k.startsWith(prefix))) return
    if (!getCloudState().dirty) setCloudState({ dirty: true })
    scheduleUpload()
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flushIfDirty()
  }

  Dexie.on('storagemutated', onMutated)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('online', flushIfDirty)
  flushIfDirty()

  return () => {
    Dexie.on('storagemutated').unsubscribe(onMutated)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('online', flushIfDirty)
    cancelScheduledUpload()
  }
}
