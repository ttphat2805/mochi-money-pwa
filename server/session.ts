// ── Stateless session tokens ─────────────────────────────────────
// `<base64url(payload)>.<base64url(HMAC-SHA256)>` with payload { sub, exp, auth }.
// Issued after a passkey ceremony; stored on the device and refreshed on
// every successful backup. `auth` (time of the passkey ceremony) is carried
// over on refresh, so sliding renewals stop after SESSION_MAX_AGE_MS and
// Face ID is asked again. Revocation is checked by the caller (the user
// must still have a passkey on record).

import { createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_TTL_MS = 180 * 24 * 60 * 60 * 1000 // 180 days
/** Absolute cap for sliding renewals, counted from the passkey ceremony */
export const SESSION_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000

interface Payload {
  sub: string
  exp: number
  auth: number
}

export interface Session {
  userId: string
  /** When the passkey ceremony behind this session happened */
  authAt: number
}

function sign(data: string, secret: string): string {
  return createHmac('sha256', secret).update(data).digest('base64url')
}

/** `authAt` defaults to now (a fresh passkey ceremony); pass it through on refresh. */
export function issueToken(
  userId: string, secret: string, now = Date.now(), authAt = now,
): { token: string; expiresAt: number } {
  const expiresAt = Math.min(now + SESSION_TTL_MS, authAt + SESSION_MAX_AGE_MS)
  const body = Buffer.from(JSON.stringify({ sub: userId, exp: expiresAt, auth: authAt } satisfies Payload)).toString('base64url')
  return { token: `${body}.${sign(body, secret)}`, expiresAt }
}

/** The session of a valid, unexpired token — otherwise null. */
export function verifyToken(token: string, secret: string, now = Date.now()): Session | null {
  const [body, sig, extra] = token.split('.')
  if (!body || !sig || extra !== undefined) return null
  const expected = Buffer.from(sign(body, secret))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<Payload>
    if (typeof p.sub !== 'string' || typeof p.exp !== 'number' || typeof p.auth !== 'number') return null
    if (p.exp <= now || now - p.auth >= SESSION_MAX_AGE_MS) return null
    return { userId: p.sub, authAt: p.auth }
  } catch {
    return null
  }
}
