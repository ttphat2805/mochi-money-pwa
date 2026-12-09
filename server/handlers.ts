// ── API handlers (framework-free: Request in, Response out) ──────
// `api/*.ts` wires these to Vercel with the real Store and WebAuthn
// functions; tests inject fakes.

import { randomBytes } from 'node:crypto'
import type {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server'
import type { Store } from './store.js'
import { issueToken, verifyToken, type Session } from './session.js'

export interface WebAuthnFns {
  generateRegistrationOptions: typeof generateRegistrationOptions
  verifyRegistrationResponse: typeof verifyRegistrationResponse
  generateAuthenticationOptions: typeof generateAuthenticationOptions
  verifyAuthenticationResponse: typeof verifyAuthenticationResponse
}

export interface Deps {
  store: Store
  rpId: string
  origins: string[]
  sessionSecret: string
  webauthn: WebAuthnFns
  now?: () => Date
}

export const CHALLENGE_TTL_MS = 5 * 60 * 1000
/** Under Vercel's 4.5 MB request body limit */
export const MAX_BACKUP_BYTES = 4 * 1024 * 1024
/** Snapshots kept per user — a bad upload never erases the only copy */
export const BACKUPS_KEPT = 10

// ── HTTP helpers ──────────────────────────────────────────────

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })

const fail = (status: number, error: string) => json({ error }, status)

const randomId = () => randomBytes(16).toString('base64url')

function originAllowed(request: Request, deps: Deps): boolean {
  const origin = request.headers.get('origin')
  return origin !== null && deps.origins.includes(origin)
}

/**
 * Valid token AND the user still has a passkey on record — deleting the
 * cloud data removes the passkeys, which revokes every outstanding token.
 */
async function sessionFromAuth(request: Request, deps: Deps, now: Date): Promise<Session | null> {
  const m = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')
  const session = m ? verifyToken(m[1], deps.sessionSecret, now.getTime()) : null
  if (!session) return null
  return (await deps.store.hasCredentials(session.userId)) ? session : null
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}

// ── /api/auth — passkey ceremonies ────────────────────────────

export async function handleAuth(request: Request, deps: Deps): Promise<Response> {
  if (request.method !== 'POST') return fail(405, 'method_not_allowed')
  if (!originAllowed(request, deps)) return fail(403, 'origin_not_allowed')
  const now = deps.now?.() ?? new Date()
  const body = await readJson(request)
  if (!body) return fail(400, 'invalid_body')
  const { store, webauthn: wa, rpId } = deps

  switch (body.action) {
    case 'register-options': {
      const userId = randomId()
      const options = await wa.generateRegistrationOptions({
        rpName: 'Mochi',
        rpID: rpId,
        userID: new TextEncoder().encode(userId),
        userName: `Mochi · ${now.toISOString().slice(0, 10)}`,
        userDisplayName: 'Mochi',
        attestationType: 'none',
        authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
      })
      const challengeId = randomId()
      await store.saveChallenge({
        id: challengeId, challenge: options.challenge, kind: 'register', userId,
        expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS),
      })
      return json({ challengeId, options })
    }

    case 'register-verify': {
      const c = typeof body.challengeId === 'string' ? await store.takeChallenge(body.challengeId, now) : null
      if (!c || c.kind !== 'register' || !c.userId) return fail(400, 'challenge_expired')
      let result
      try {
        result = await wa.verifyRegistrationResponse({
          response: body.response as Parameters<WebAuthnFns['verifyRegistrationResponse']>[0]['response'],
          expectedChallenge: c.challenge,
          expectedOrigin: deps.origins,
          expectedRPID: rpId,
          requireUserVerification: false,
        })
      } catch {
        return fail(400, 'verification_failed')
      }
      if (!result.verified) return fail(400, 'verification_failed')
      const { credential } = result.registrationInfo
      await store.saveCredential({
        id: credential.id, userId: c.userId, publicKey: credential.publicKey,
        counter: credential.counter, transports: credential.transports, createdAt: now,
      })
      return json(issueToken(c.userId, deps.sessionSecret, now.getTime()))
    }

    case 'login-options': {
      const options = await wa.generateAuthenticationOptions({ rpID: rpId, userVerification: 'preferred' })
      const challengeId = randomId()
      await store.saveChallenge({
        id: challengeId, challenge: options.challenge, kind: 'login',
        expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS),
      })
      return json({ challengeId, options })
    }

    case 'login-verify': {
      const c = typeof body.challengeId === 'string' ? await store.takeChallenge(body.challengeId, now) : null
      if (!c || c.kind !== 'login') return fail(400, 'challenge_expired')
      const response = body.response as Parameters<WebAuthnFns['verifyAuthenticationResponse']>[0]['response']
      const cred = typeof response?.id === 'string' ? await store.getCredential(response.id) : null
      // Passkey still on the phone but its backups were deleted
      if (!cred) return fail(404, 'unknown_passkey')
      let result
      try {
        result = await wa.verifyAuthenticationResponse({
          response,
          expectedChallenge: c.challenge,
          expectedOrigin: deps.origins,
          expectedRPID: rpId,
          credential: {
            id: cred.id, publicKey: cred.publicKey, counter: cred.counter,
            transports: cred.transports as never,
          },
          requireUserVerification: false,
        })
      } catch {
        return fail(400, 'verification_failed')
      }
      if (!result.verified) return fail(400, 'verification_failed')
      await store.updateCounter(cred.id, result.authenticationInfo.newCounter)
      return json(issueToken(cred.userId, deps.sessionSecret, now.getTime()))
    }

    default:
      return fail(400, 'unknown_action')
  }
}

// ── /api/backup — snapshots ───────────────────────────────────

/** Minimal shape check — the app validates fully before restoring. */
function transactionCountOf(raw: string): number | null {
  try {
    const b = JSON.parse(raw) as { version?: unknown; data?: { transactions?: unknown; categories?: unknown } }
    if (b?.version !== 1 || !Array.isArray(b.data?.transactions) || !Array.isArray(b.data?.categories)) return null
    return (b.data.transactions as { deletedAt?: unknown }[]).filter((t) => !t?.deletedAt).length
  } catch {
    return null
  }
}

export async function handleBackup(request: Request, deps: Deps): Promise<Response> {
  // Browsers omit Origin on same-origin GETs. Reads are token-only (a bearer
  // header, never a cookie, so no CSRF); writes must come from our pages.
  if (request.method !== 'GET' && !originAllowed(request, deps)) return fail(403, 'origin_not_allowed')
  const now = deps.now?.() ?? new Date()
  const session = await sessionFromAuth(request, deps, now)
  if (!session) return fail(401, 'unauthorized')
  const { userId } = session

  switch (request.method) {
    case 'GET': {
      const b = await deps.store.getLatestBackup(userId)
      if (!b) return fail(404, 'no_backup')
      return json({ createdAt: b.createdAt.toISOString(), transactionCount: b.transactionCount, size: b.size, data: b.data })
    }

    case 'PUT': {
      const declared = Number(request.headers.get('content-length') ?? 0)
      if (declared > MAX_BACKUP_BYTES) return fail(413, 'too_large')
      const raw = await request.text()
      const size = new TextEncoder().encode(raw).byteLength
      if (size > MAX_BACKUP_BYTES) return fail(413, 'too_large')
      const transactionCount = transactionCountOf(raw)
      if (transactionCount === null) return fail(400, 'invalid_backup')
      await deps.store.putBackup({ userId, createdAt: now, size, transactionCount, data: raw }, BACKUPS_KEPT)
      // Sliding session: an active device never needs Face ID again
      return json({ createdAt: now.toISOString(), ...issueToken(userId, deps.sessionSecret, now.getTime(), session.authAt) })
    }

    case 'DELETE': {
      await deps.store.deleteUser(userId)
      return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })
    }

    default:
      return fail(405, 'method_not_allowed')
  }
}
