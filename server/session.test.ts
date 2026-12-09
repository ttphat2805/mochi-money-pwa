import { describe, expect, it } from 'vitest'
import { SESSION_MAX_AGE_MS, SESSION_TTL_MS, issueToken, verifyToken } from './session'

const SECRET = 'x'.repeat(32)

describe('session tokens', () => {
  it('round-trips the user id', () => {
    const { token, expiresAt } = issueToken('user-1', SECRET, 1000)
    expect(expiresAt).toBe(1000 + SESSION_TTL_MS)
    expect(verifyToken(token, SECRET, 2000)).toEqual({ userId: 'user-1', authAt: 1000 })
  })

  it('rejects expired tokens', () => {
    const { token } = issueToken('user-1', SECRET, 0)
    expect(verifyToken(token, SECRET, SESSION_TTL_MS)).toBeNull()
  })

  it('caps sliding renewals at the max age from the passkey ceremony', () => {
    const authAt = 0
    const lateRefresh = SESSION_MAX_AGE_MS - 1000
    const { token, expiresAt } = issueToken('user-1', SECRET, lateRefresh, authAt)
    expect(expiresAt).toBe(SESSION_MAX_AGE_MS)
    expect(verifyToken(token, SECRET, lateRefresh + 10)).toEqual({ userId: 'user-1', authAt })
    expect(verifyToken(token, SECRET, SESSION_MAX_AGE_MS)).toBeNull()
  })

  it('rejects a wrong secret and tampered payloads', () => {
    const { token } = issueToken('user-1', SECRET, 0)
    expect(verifyToken(token, 'y'.repeat(32), 1)).toBeNull()
    const [, sig] = token.split('.')
    const forged = Buffer.from(JSON.stringify({ sub: 'user-2', exp: 9e15, auth: 0 })).toString('base64url')
    expect(verifyToken(`${forged}.${sig}`, SECRET, 1)).toBeNull()
    expect(verifyToken('garbage', SECRET, 1)).toBeNull()
    expect(verifyToken(`${token}.extra`, SECRET, 1)).toBeNull()
  })
})
