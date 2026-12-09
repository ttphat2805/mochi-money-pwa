// POST /api/auth — passkey register / sign-in (see server/handlers.ts)
import { route } from '../server/deps.js'
import { handleAuth } from '../server/handlers.js'

export const POST = route(handleAuth)
