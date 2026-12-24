# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project

**Mochi** — a mobile-first, offline-first personal expense tracker PWA. All data lives in the
browser (IndexedDB via Dexie); the only server part is the optional passkey cloud backup
(`api/` + `server/`, see below). UI copy is **Vietnamese**, currency is **VND**.

## Commands

```bash
npm install        # .npmrc sets legacy-peer-deps=true
npm run dev        # Vite dev server → http://localhost:5173 (SW enabled in dev)
npm run build      # tsc -b && vite build → dist/
npm run lint       # ESLint (flat config)
npm test           # Vitest unit tests (src/**/*.test.ts)
npm run preview    # serve the production build
node scripts/generate-icons.mjs  # re-render public/ icons from design-system/moneyapp/brand/mochi-icon.svg
```

Unit tests cover pure helpers only (e.g. `src/lib/debt.test.ts`). Before finishing a change, run
`npm test`, `npm run lint` and `npm run build` (the build is the type check).

## Stack

React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS 4 (`@theme` tokens in `src/index.css`,
no tailwind config file) · shadcn/ui on Radix (`src/components/ui`) · vaul drawers · Zustand ·
Dexie + `dexie-react-hooks` · Recharts · framer-motion · date-fns · sonner · lucide-react ·
vite-plugin-pwa (`injectManifest`) · Vercel Speed Insights.

Path alias: `@/` → `src/`.

## Architecture

```
src/
  App.tsx          # init (seed → load categories → fixed-expense check), screen stack, tabs
  main.tsx
  sw.ts            # custom service worker: precache + daily recurring reminder notifications
  components/      # shared UI; components/ui = shadcn primitives
  features/<name>/ # screens & feature components (home, quick-add, calendar, dashboard,
                   #   recurring, fixed-expenses, settings, transactions, debts)
  hooks/           # data hooks (mostly useLiveQuery over Dexie) and UI hooks
  stores/          # Zustand stores (app UI state, CRUD wrappers over Dexie)
  lib/             # db, utils, backup/export, notifications, personalization, launch params
  types/index.ts   # domain types + seed categories + palettes
```

- **Navigation** is a hand-rolled screen stack in `App.tsx` (`Screen` union + `push`/`pop`
  synced with `window.history`). No router. Bottom tabs: `home | budget | calendar | overview`.
  Last tab is persisted in `localStorage['active-tab']`.
- **Reactive reads**: prefer `useLiveQuery` in hooks; stores are used for writes and shared UI state
  (e.g. `useAppStore().openQuickAdd(...)`).
- **Heavy screens** (Calendar, Dashboard, Budget) are `lazy()`-loaded with `Suspense`.
- **Launch params** (`lib/launchParams.ts`): `/?add=35000&cat=cafe`, `/?tab=calendar` — used by
  manifest shortcuts in `vite.config.ts`. Category matching strips Vietnamese diacritics.

## Cloud backup (passkey)

Optional, off by default. Local-first stays the source of truth; when enabled, a full backup
snapshot (same JSON as "Xuất dữ liệu") is uploaded after changes (debounced 15s, flushed when the
app is hidden / back online).

- Client: `lib/cloudBackup.ts` (state in `localStorage['cloud-backup']`, Dexie `storagemutated`
  watcher started in `App.tsx`), `hooks/useCloudBackup.ts`, `features/settings/CloudBackupCard.tsx`,
  `features/home/CloudRestoreLink.tsx` (empty-state restore).
- Server: Vercel Functions `api/auth.ts` (passkey register/sign-in via SimpleWebAuthn) and
  `api/backup.ts` (GET/PUT/DELETE snapshots). Logic lives framework-free in `server/handlers.ts`
  (unit-tested with `createMemoryStore`); `server/mongoStore.ts` is the MongoDB store.
- No accounts: a discoverable passkey (iCloud Keychain) identifies the user; the API issues an
  HMAC session token (180 days, refreshed on every upload). Last 10 snapshots kept per user.
- Restoring never arms auto-backup until the user confirms, so a fresh empty install can't
  overwrite the cloud copy.
- Env vars (Vercel project settings, never `VITE_`): see `.env.example`. Passkeys only work on the
  domain in `WEBAUTHN_RP_ID` — not on Vercel preview URLs. Plain `npm run dev` has no `/api`;
  use `vercel dev` with a `.env` to test end to end.

## Data rules (important)

- DB name `ChiTieuDB`, schema in `src/lib/db.ts`. **Never edit an existing `db.version(n)`** —
  add a new version (with `.upgrade()` if data must change). Users' data is on-device only, so a
  broken migration cannot be fixed server-side.
- `Transaction.date` is a `'YYYY-MM-DD'` string — never a `Date` or timestamp. Use helpers in
  `lib/utils.ts` (`getTodayString`, `formatDateToString`, ...). Month keys are `'YYYY-MM'`.
- Amounts are raw integer VND numbers; format only for display (`formatVND`, `formatShort`).
- Deletion is **soft** (`deletedAt`) with an undo window, then hard delete. Every spending query
  must exclude `deletedAt` rows.
- `isNote: true` transactions are kept in history but **excluded from all totals** (budget,
  calendar heatmap, dashboard). Use `sumSpent()` or filter `!tx.isNote`.
- The debt book (`debts`, `debtPayments`, `features/debts`) is **separate from spending**: it is
  never counted in transactions, budgets, calendar or dashboard totals.
- If you add a table or field, update backup/restore (`lib/backup.ts`, `lib/data-export.ts`) too.
- Small preferences live in `localStorage` (`active-tab`, `personalization`,
  `install-banner-dismissed`, notification settings).

## UI conventions

- Mobile-first, max width ~480px, **light + dark themes** (`data-theme` on `<html>`, preference in
  `localStorage['personalization'].theme`, see `lib/theme.ts`). Use theme tokens (`bg-card`,
  `text-text-muted`, `text-accent-dark`, `bg-fill`, `border-border`, ...) from `src/index.css` —
  never `white/N`, `black/N` or raw hex on neutral surfaces, or the light theme breaks.
  Accent color is user-customizable at runtime (`applyAccentColor`), so use `--color-accent*`.
- Layout: accent band (`.app-frame`) + rounded content sheet (`.app-sheet`); Home draws its header
  on the band. Check UI changes in both themes.
- Design reference: `design-system/moneyapp/MASTER.md`.
- Tap targets ≥ 44px (global `button { min-height: 44px }`; see `closeButtonClass` in `lib/utils.ts`).
- Call `triggerHaptic()` (`lib/haptic.ts`) on meaningful taps, consistent with existing components.
- iOS Safari quirks matter: keyboard handling goes through `useIOSKeyboard` / `useKeyboardInset`.
  Test sheets/inputs with the on-screen keyboard in mind.
- All user-facing strings are Vietnamese.

## Code style

- Match surrounding code: functional components, named exports, `type` imports
  (`verbatimModuleSyntax`), short `// ──` section comments, JSDoc on non-obvious helpers.
- Keep react-refresh happy: component files should only export components (shared constants go
  in `lib/`).
- Commit messages: conventional commits (`feat:`, `fix:`, `refactor:`), English.

## Gotchas

- `dev-dist/` is generated by the PWA plugin in dev mode but is currently tracked in git — avoid
  committing incidental changes to it.
- Service worker updates surface as a "Có bản cập nhật mới" toast (`hooks/useAppUpdate.ts`). Keep
  `registerType: 'prompt'` and the `SKIP_WAITING` handler in `sw.ts` together, or it stops working.
- Deploy target is static hosting (Vercel): build `npm run build`, output `dist`.
