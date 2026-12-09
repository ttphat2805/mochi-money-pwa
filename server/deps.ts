// ── Production wiring: env config + MongoDB + SimpleWebAuthn ─────

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server'
import { getConfig } from './config.js'
import type { Deps } from './handlers.js'
import { createMongoStore } from './mongoStore.js'

let deps: Deps | null = null

export function getDeps(): Deps {
  if (deps) return deps
  const cfg = getConfig()
  deps = {
    store: createMongoStore(cfg.mongoUri, cfg.mongoDb),
    rpId: cfg.rpId,
    origins: cfg.origins,
    sessionSecret: cfg.sessionSecret,
    webauthn: {
      generateRegistrationOptions,
      verifyRegistrationResponse,
      generateAuthenticationOptions,
      verifyAuthenticationResponse,
    },
  }
  return deps
}

/** Wraps a handler so config/DB failures become a logged 500, not a crash. */
export function route(handler: (request: Request, deps: Deps) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    try {
      return await handler(request, getDeps())
    } catch (err) {
      console.error('[api]', err)
      return new Response(JSON.stringify({ error: 'server_error' }), {
        status: 500,
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      })
    }
  }
}
