// ── Persistence contract for passkeys, challenges and backups ────
// Mongo implementation in mongoStore.ts; in-memory one for tests.

export interface StoredCredential {
  /** base64url credential id */
  id: string
  userId: string
  publicKey: Uint8Array<ArrayBuffer>
  counter: number
  transports?: string[]
  createdAt: Date
}

export interface StoredChallenge {
  id: string
  challenge: string
  kind: 'register' | 'login'
  /** Pre-allocated user id for a registration ceremony */
  userId?: string
  expiresAt: Date
}

export interface BackupMeta {
  createdAt: Date
  size: number
  transactionCount: number
}

export interface StoredBackup extends BackupMeta {
  userId: string
  /** The backup JSON exactly as the app exported it */
  data: string
}

export interface Store {
  saveChallenge(c: StoredChallenge): Promise<void>
  /** Single use: returns and deletes the challenge (null if missing or expired). */
  takeChallenge(id: string, now: Date): Promise<StoredChallenge | null>

  saveCredential(c: StoredCredential): Promise<void>
  getCredential(id: string): Promise<StoredCredential | null>
  updateCounter(id: string, counter: number): Promise<void>
  /** False once the user's cloud data was deleted — revokes their sessions. */
  hasCredentials(userId: string): Promise<boolean>

  /** Inserts a snapshot and keeps only the newest `keep` for that user. */
  putBackup(b: StoredBackup, keep: number): Promise<void>
  getLatestBackup(userId: string): Promise<StoredBackup | null>
  /** Removes every backup and passkey record of the user. */
  deleteUser(userId: string): Promise<void>
}

/** In-memory Store — unit tests and local experiments only. */
export function createMemoryStore(): Store {
  const challenges = new Map<string, StoredChallenge>()
  const credentials = new Map<string, StoredCredential>()
  let backups: StoredBackup[] = []

  return {
    async saveChallenge(c) {
      challenges.set(c.id, c)
    },
    async takeChallenge(id, now) {
      const c = challenges.get(id) ?? null
      challenges.delete(id)
      return c && c.expiresAt > now ? c : null
    },
    async saveCredential(c) {
      credentials.set(c.id, c)
    },
    async getCredential(id) {
      return credentials.get(id) ?? null
    },
    async updateCounter(id, counter) {
      const c = credentials.get(id)
      if (c) c.counter = counter
    },
    async hasCredentials(userId) {
      for (const c of credentials.values()) if (c.userId === userId) return true
      return false
    },
    async putBackup(b, keep) {
      backups.push(b)
      const mine = backups
        .filter((x) => x.userId === b.userId)
        .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime())
      const drop = new Set(mine.slice(keep))
      backups = backups.filter((x) => !drop.has(x))
    },
    async getLatestBackup(userId) {
      const mine = backups
        .filter((x) => x.userId === userId)
        .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime())
      return mine[0] ?? null
    },
    async deleteUser(userId) {
      backups = backups.filter((x) => x.userId !== userId)
      for (const [id, c] of credentials) if (c.userId === userId) credentials.delete(id)
    },
  }
}
