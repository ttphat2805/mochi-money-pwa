// GET | PUT | DELETE /api/backup — cloud snapshots (see server/handlers.ts)
import { route } from '../server/deps.js'
import { handleBackup } from '../server/handlers.js'

const handler = route(handleBackup)
export const GET = handler
export const PUT = handler
export const DELETE = handler
