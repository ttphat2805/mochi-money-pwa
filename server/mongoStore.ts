// ── MongoDB-backed Store ─────────────────────────────────────────
// The client is cached on the module so warm serverless invocations reuse
// the connection pool instead of reconnecting on every request.

import { Binary, MongoClient, type Collection } from 'mongodb'
import type { Store, StoredBackup, StoredChallenge } from './store.js'

interface ChallengeDoc extends Omit<StoredChallenge, 'id'> { _id: string }
interface CredentialDoc {
  _id: string
  userId: string
  publicKey: Binary
  counter: number
  transports?: string[]
  createdAt: Date
}
type BackupDoc = StoredBackup

let clientPromise: Promise<MongoClient> | null = null
let indexesReady: Promise<unknown> | null = null

async function collections(uri: string, dbName: string) {
  clientPromise ??= new MongoClient(uri, { maxPoolSize: 5 }).connect().catch((err: unknown) => {
    clientPromise = null // retry on the next request instead of caching the failure
    throw err
  })
  const db = (await clientPromise).db(dbName)
  const c = {
    challenges: db.collection<ChallengeDoc>('challenges'),
    credentials: db.collection<CredentialDoc>('credentials'),
    backups: db.collection<BackupDoc>('backups'),
  }
  indexesReady ??= Promise.all([
    // Unfinished ceremonies expire on their own
    c.challenges.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.credentials.createIndex({ userId: 1 }),
    c.backups.createIndex({ userId: 1, createdAt: -1 }),
  ]).catch((err: unknown) => {
    indexesReady = null
    throw err
  })
  await indexesReady
  return c
}

export function createMongoStore(uri: string, dbName: string): Store {
  const get = () => collections(uri, dbName)
  const pruneOld = async (col: Collection<BackupDoc>, userId: string, keep: number) => {
    const stale = await col
      .find({ userId }, { projection: { _id: 1 } })
      .sort({ createdAt: -1 })
      .skip(keep)
      .toArray()
    if (stale.length) await col.deleteMany({ _id: { $in: stale.map((d) => d._id) } })
  }

  return {
    async saveChallenge({ id, ...rest }) {
      await (await get()).challenges.insertOne({ _id: id, ...rest })
    },
    async takeChallenge(id, now) {
      const doc = await (await get()).challenges.findOneAndDelete({ _id: id })
      if (!doc || doc.expiresAt <= now) return null
      const { _id, ...rest } = doc
      return { id: _id, ...rest }
    },
    async saveCredential({ id, publicKey, ...rest }) {
      await (await get()).credentials.insertOne({ _id: id, publicKey: new Binary(publicKey), ...rest })
    },
    async getCredential(id) {
      const doc = await (await get()).credentials.findOne({ _id: id })
      if (!doc) return null
      const { _id, publicKey, ...rest } = doc
      return { id: _id, publicKey: new Uint8Array(publicKey.buffer), ...rest }
    },
    async updateCounter(id, counter) {
      await (await get()).credentials.updateOne({ _id: id }, { $set: { counter } })
    },
    async hasCredentials(userId) {
      return (await (await get()).credentials.countDocuments({ userId }, { limit: 1 })) > 0
    },
    async putBackup(b, keep) {
      const { backups } = await get()
      await backups.insertOne({ ...b })
      await pruneOld(backups, b.userId, keep)
    },
    async getLatestBackup(userId) {
      const doc = await (await get()).backups.findOne({ userId }, { sort: { createdAt: -1 }, projection: { _id: 0 } })
      return doc ?? null
    },
    async deleteUser(userId) {
      const { backups, credentials } = await get()
      await Promise.all([backups.deleteMany({ userId }), credentials.deleteMany({ userId })])
    },
  }
}
