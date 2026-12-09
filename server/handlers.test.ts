import { describe, expect, it, vi } from 'vitest'
import * as simple from '@simplewebauthn/server'
import { BACKUPS_KEPT, MAX_BACKUP_BYTES, handleAuth, handleBackup, type Deps } from './handlers'
import { createMemoryStore } from './store'

const ORIGIN = 'https://mochi.test'
const SECRET = 's'.repeat(32)

/** Real option generation; verification faked (no authenticator in Node). */
function makeDeps(overrides: Partial<Deps['webauthn']> = {}) {
  const store = createMemoryStore()
  let clock = new Date('2026-12-09T10:00:00Z')
  const deps: Deps = {
    store,
    rpId: 'mochi.test',
    origins: [ORIGIN],
    sessionSecret: SECRET,
    now: () => clock,
    webauthn: {
      generateRegistrationOptions: simple.generateRegistrationOptions,
      generateAuthenticationOptions: simple.generateAuthenticationOptions,
      verifyRegistrationResponse: vi.fn(async () => ({
        verified: true,
        registrationInfo: { credential: { id: 'cred-1', publicKey: new Uint8Array([1, 2, 3]), counter: 0, transports: ['internal'] } },
      })) as unknown as Deps['webauthn']['verifyRegistrationResponse'],
      verifyAuthenticationResponse: vi.fn(async () => ({
        verified: true,
        authenticationInfo: { newCounter: 7, credentialID: 'cred-1' },
      })) as unknown as Deps['webauthn']['verifyAuthenticationResponse'],
      ...overrides,
    },
  }
  return { deps, store, tick: (ms: number) => (clock = new Date(clock.getTime() + ms)) }
}

const post = (body: unknown, origin = ORIGIN) =>
  new Request(`${ORIGIN}/api/auth`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

const backupReq = (method: string, token?: string, body?: string, origin: string | null = ORIGIN) =>
  new Request(`${ORIGIN}/api/backup`, {
    method,
    headers: { ...(origin ? { origin } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body,
  })

const backupJson = (txCount: number) =>
  JSON.stringify({
    version: 1,
    data: { categories: [], transactions: Array.from({ length: txCount }, (_, i) => ({ id: i, amount: 1 })) },
  })

async function register(deps: Deps) {
  const opts = await (await handleAuth(post({ action: 'register-options' }), deps)).json()
  const res = await handleAuth(post({ action: 'register-verify', challengeId: opts.challengeId, response: {} }), deps)
  return { opts, res, body: await res.json() }
}

describe('handleAuth', () => {
  it('registers a discoverable passkey and returns a session token', async () => {
    const { deps, store } = makeDeps()
    const { opts, res, body } = await register(deps)
    expect(opts.options.rp).toEqual({ name: 'Mochi', id: 'mochi.test' })
    expect(opts.options.authenticatorSelection.residentKey).toBe('required')
    expect(res.status).toBe(200)
    expect(typeof body.token).toBe('string')
    expect((await store.getCredential('cred-1'))?.publicKey).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('makes challenges single-use and short-lived', async () => {
    const { deps, tick } = makeDeps()
    const opts = await (await handleAuth(post({ action: 'register-options' }), deps)).json()
    const verify = () => handleAuth(post({ action: 'register-verify', challengeId: opts.challengeId, response: {} }), deps)
    expect((await verify()).status).toBe(200)
    expect((await verify()).status).toBe(400) // replay

    const opts2 = await (await handleAuth(post({ action: 'register-options' }), deps)).json()
    tick(6 * 60 * 1000)
    const late = await handleAuth(post({ action: 'register-verify', challengeId: opts2.challengeId, response: {} }), deps)
    expect(late.status).toBe(400)
  })

  it('signs in with a known passkey and updates its counter', async () => {
    const { deps, store } = makeDeps()
    await register(deps)
    const opts = await (await handleAuth(post({ action: 'login-options' }), deps)).json()
    const res = await handleAuth(post({ action: 'login-verify', challengeId: opts.challengeId, response: { id: 'cred-1' } }), deps)
    expect(res.status).toBe(200)
    expect((await store.getCredential('cred-1'))?.counter).toBe(7)
  })

  it('reports an unknown passkey', async () => {
    const { deps } = makeDeps()
    const opts = await (await handleAuth(post({ action: 'login-options' }), deps)).json()
    const res = await handleAuth(post({ action: 'login-verify', challengeId: opts.challengeId, response: { id: 'nope' } }), deps)
    expect(res.status).toBe(404)
  })

  it('rejects failed verification, foreign origins and bad bodies', async () => {
    const { deps } = makeDeps({
      verifyRegistrationResponse: vi.fn(async () => {
        throw new Error('bad signature')
      }) as unknown as Deps['webauthn']['verifyRegistrationResponse'],
    })
    expect((await register(deps)).res.status).toBe(400)
    expect((await handleAuth(post({ action: 'register-options' }, 'https://evil.test'), deps)).status).toBe(403)
    expect((await handleAuth(post({ action: 'whatever' }), deps)).status).toBe(400)
    const notJson = new Request(`${ORIGIN}/api/auth`, { method: 'POST', headers: { origin: ORIGIN }, body: '{' })
    expect((await handleAuth(notJson, deps)).status).toBe(400)
  })
})

describe('handleBackup', () => {
  it('requires a valid token', async () => {
    const { deps } = makeDeps()
    expect((await handleBackup(backupReq('GET'), deps)).status).toBe(401)
    expect((await handleBackup(backupReq('GET', 'forged.token'), deps)).status).toBe(401)
  })

  it('stores snapshots and returns the newest', async () => {
    const { deps, tick } = makeDeps()
    const { body } = await register(deps)
    expect((await handleBackup(backupReq('GET', body.token), deps)).status).toBe(404)

    const put1 = await handleBackup(backupReq('PUT', body.token, backupJson(2)), deps)
    expect(put1.status).toBe(200)
    expect(typeof (await put1.json()).token).toBe('string') // sliding session
    tick(1000)
    await handleBackup(backupReq('PUT', body.token, backupJson(5)), deps)

    const latest = await (await handleBackup(backupReq('GET', body.token), deps)).json()
    expect(latest.transactionCount).toBe(5)
    expect(JSON.parse(latest.data).data.transactions).toHaveLength(5)
  })

  it(`keeps only the newest ${BACKUPS_KEPT} snapshots per user`, async () => {
    const { deps, store, tick } = makeDeps()
    const { body } = await register(deps)
    for (let i = 1; i <= BACKUPS_KEPT + 3; i++) {
      tick(1000)
      await handleBackup(backupReq('PUT', body.token, backupJson(i)), deps)
    }
    expect((await store.getLatestBackup((await store.getCredential('cred-1'))!.userId))?.transactionCount).toBe(BACKUPS_KEPT + 3)
  })

  it('rejects invalid or oversized backups', async () => {
    const { deps } = makeDeps()
    const { body } = await register(deps)
    expect((await handleBackup(backupReq('PUT', body.token, '{"version":2}'), deps)).status).toBe(400)
    expect((await handleBackup(backupReq('PUT', body.token, 'nope'), deps)).status).toBe(400)
    const huge = 'x'.repeat(MAX_BACKUP_BYTES + 1)
    expect((await handleBackup(backupReq('PUT', body.token, huge), deps)).status).toBe(413)
  })

  it('allows same-origin GETs without an Origin header, but not writes', async () => {
    const { deps } = makeDeps()
    const { body } = await register(deps)
    await handleBackup(backupReq('PUT', body.token, backupJson(1)), deps)
    expect((await handleBackup(backupReq('GET', body.token, undefined, null), deps)).status).toBe(200)
    expect((await handleBackup(backupReq('PUT', body.token, backupJson(1), null), deps)).status).toBe(403)
    expect((await handleBackup(backupReq('DELETE', body.token, undefined, 'https://evil.test'), deps)).status).toBe(403)
  })

  it('deletes all cloud data of the user', async () => {
    const { deps, store } = makeDeps()
    const { body } = await register(deps)
    await handleBackup(backupReq('PUT', body.token, backupJson(1)), deps)
    expect((await handleBackup(backupReq('DELETE', body.token), deps)).status).toBe(204)
    expect(await store.getCredential('cred-1')).toBeNull()
    // Deleting revokes the session: no reads, and no re-creating backups
    expect((await handleBackup(backupReq('GET', body.token), deps)).status).toBe(401)
    expect((await handleBackup(backupReq('PUT', body.token, backupJson(1)), deps)).status).toBe(401)
  })
})
