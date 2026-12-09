// ── Server configuration (Vercel environment variables) ──────────
// Never prefixed with VITE_: these must not reach the client bundle.

export interface ServerConfig {
  mongoUri: string
  mongoDb: string
  /** WebAuthn relying party ID — the production domain, e.g. mochi.example.com */
  rpId: string
  /** Allowed page origins, e.g. https://mochi.example.com */
  origins: string[]
  /** HMAC key for session tokens (≥ 32 chars) */
  sessionSecret: string
}

function required(name: string): string {
  const v = process.env[name]?.trim()
  if (!v) throw new Error(`Missing environment variable ${name}`)
  return v
}

let cached: ServerConfig | null = null

export function getConfig(): ServerConfig {
  if (cached) return cached
  const sessionSecret = required('SESSION_SECRET')
  if (sessionSecret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters')
  cached = {
    mongoUri: required('MONGODB_URI'),
    mongoDb: process.env.MONGODB_DB?.trim() || 'mochi',
    rpId: required('WEBAUTHN_RP_ID'),
    origins: required('WEBAUTHN_ORIGINS').split(',').map((o) => o.trim()).filter(Boolean),
    sessionSecret,
  }
  return cached
}
