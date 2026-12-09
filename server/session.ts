// ── Stateless session tokens ─────────────────────────────────────
// `<base64url(payload)>.<base64url(HMAC-SHA256)>` with payload { sub, exp }.
// Issued after a passkey ceremony; stored on the device and refreshed on
// every successful backup, so an active device never has to re-authenticate.

import { createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_TTL_MS = 180 * 24 * 60 * 60 * 1000 // 180 days

interface Payload {
  sub: string
  exp: number
}

function sign(data: string, secret: string): string {
  return createHmac('sha256', secret).update(data).digest('base64url')
}

export function issueToken(userId: string, secret: string, now = Date.now()): { token: string; expiresAt: number } {
  const expiresAt = now + SESSION_TTL_MS
  const body = Buffer.from(JSON.stringify({ sub: userId, exp: expiresAt } satisfies Payload)).toString('base64url')
  return { token: `${body}.${sign(body, secret)}`, expiresAt }
}

/** The user id of a valid, unexpired token — otherwise null. */
export function verifyToken(token: string, secret: string, now = Date.now()): string | null {
  const [body, sig, extra] = token.split('.')
  if (!body || !sig || extra !== undefined) return null
  const expected = Buffer.from(sign(body, secret))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<Payload>
    if (typeof p.sub !== 'string' || typeof p.exp !== 'number' || p.exp <= now) return null
    return p.sub
  } catch {
    return null
  }
}
