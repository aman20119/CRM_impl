<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AutoPilot CRM – project notes

AI-styled CRM for a single-branch German car dealership (new + used European cars). UI in German (default) and English.

## Stack
- Next.js 16 (App Router, Turbopack, `src/proxy.ts` = middleware), React 19, TypeScript 6
- Tailwind CSS v4 (theme tokens in `src/app/globals.css`), `motion` for animations, Recharts, cmdk, sonner, Radix Dialog
- Prisma 7 with driver adapter `@prisma/adapter-libsql` (SQLite file `dev.db` in dev). Client generated to `src/generated/prisma`.
  - `better-sqlite3` is NOT used: its native binary download is blocked by the corporate TLS proxy.
  - Enum-like columns are `String` for SQLite/Postgres portability; allowed values live in `src/lib/constants.ts` + zod schemas.
- Auth: own session (jose HS256 JWT in httpOnly cookie `ah_session`, bcryptjs cost 12). Roles: OWNER, MANAGER, SALES, ACCOUNTING.

## Commands
- `npm run dev` – dev server on http://localhost:3000
- `npm run typecheck` / `npm run lint` / `npm test` / `npm run build` – run all four before considering work done
- `npm run db:push` – sync schema to DB; `npm run db:seed` – create owner only; `npm run db:seed:sample` – owner + demo data
- Owner login: `owner@autopilot.example`, password = `SEED_ADMIN_PASSWORD` in `.env` (never commit `.env`)
- In Git Bash, paths starting with `/` in CLI args get rewritten to Windows paths – omit the leading slash.

## Design system (CELYQ-inspired)
- Brand gradient blue `#2F63E6` → cyan `#10AEE8` (96deg, utility `bg-q`), navy `#0B111B` sections (`section-dark`), dot grid (`grid-bg`), easing `cubic-bezier(.2,.7,.2,1)` (`EASE_Q`).
- Light (default) + dark theme: all colours are CSS variables in `globals.css`; `data-theme="dark"` on any element re-scopes its subtree (sidebar, dashboard hero, vehicle visuals are always dark). Theme cookie `ah_theme`, toggle in `components/shell/theme-toggle.tsx`.
- Use `bg-tint/…`, `ring-tint/…`, `border-border` instead of `white/…` so overlays work in both themes. Charts read the theme via `useTheme()`.
- Motion primitives in `components/ui/motion.tsx`: `TiltCard` (3D tilt + cursor spotlight), `Reveal`, `Magnetic`; `components/flow-pipeline.tsx` for the animated automation flow + `Marquee`.
- OS "reduce motion" setting is respected (CSS animations are disabled) – turn Windows "Animation effects" on to see full motion.

## Conventions
- Server pages (`page.tsx`) fetch with Prisma and pass plain serialisable props to a `*-view.tsx` / `*-detail.tsx` client component.
- Mutations are server actions in `src/app/actions/*.ts`: validate with zod, `assertUser(roles)`, `audit(...)`, wrap in `safeAction` (maps errors to generic codes – never leak internals), `revalidatePath`.
- Client calls actions through `useAction()` (`src/components/ui/use-action.ts`) for toasts.
- All UI strings go through `src/i18n/{en,de}.ts` (typed – `de` must match `en`). Server: `getT()`, client: `useI18n()`.
- Purchase prices / profit are stripped server-side for the SALES role.
- German tax logic is in `src/lib/pricing.ts` (19 % VAT vs. §25a margin scheme) – covered by `tests/pricing.test.ts`.
- "AI" is the deterministic on-prem engine in `src/lib/ai.ts` (lead scoring, next best action, price engine) and the intent-based assistant in `src/app/actions/ai.ts`. An EU-hosted LLM can be plugged in behind the same interfaces later.
- Dealer master data for printed quotes/contracts: `src/lib/company.ts` (placeholder – replace with real data).
- Set server timezone to `Europe/Berlin` (`TZ` env) in production – datetime-local inputs are parsed in server time.

## Calendar + two-way sync (`src/lib/calendar/`)
- `/calendar` aggregates CalendarEvent (CRM + imported), test drives, deal deliveries, lead follow-ups, open activity tasks and HU/TÜV dates (`items.ts`). Month/week/agenda views; drag & drop moves CRM events (`moveCalendarEvent`) and test drives (`rescheduleTestDrive`, with double-booking check).
- All-day dates are stored as UTC midnight with an exclusive end; the client maps them with `itemRange()` (`view.ts`, client-safe). `core.ts` uses `node:crypto` – never import it from client components.
- Sync per user to Google Calendar / Microsoft 365 (`providers.ts`, plain fetch, OAuth code flow + PKCE, state in a signed purpose-bound cookie). Tokens are AES-256-GCM encrypted (`CALENDAR_ENCRYPTION_KEY`). `CalendarSyncLink` maps CRM items ↔ external ids with a content hash (echo/loop prevention); conflict rules in `resolvePull()` (tested in `tests/calendar.test.ts`).
- Appointments sync both ways (newer side wins); test drives/deliveries are CRM-master (remote edits overwritten). Imported events are visible only to their owner. Customer names are only sent when the user opts in (GDPR).
- Sync triggers: `scheduleCalendarSync()` via `after()` from test-drive/deal/calendar actions, stale-sync on `/calendar` page load, “Sync now”, and `GET /api/cron/calendar-sync` with `Authorization: Bearer $CRON_SECRET`.
- Needs `APP_URL`, `CALENDAR_ENCRYPTION_KEY` and the provider client ID/secret (see `.env.example`); without them the calendar works and Settings shows "not set up".
- Testing the sync engine without real accounts: replace `PROVIDERS.GOOGLE` methods with an in-memory fake and run a script with `npx tsx --conditions react-server …` (the condition makes `server-only` importable).

## Email / WhatsApp templates (`src/lib/messaging/`)
- `MessageTemplate` rows (channel EMAIL|WHATSAPP, category, locale, `{{placeholders}}`, `marketing` flag). Defaults in `defaults.ts`, seeded by `db:seed` and restorable on `/templates` (matched by `key`).
- `MessageComposer` (`components/message-composer.tsx`) on lead / customer / deal detail and test-drive cards. `loadComposerContext()` builds DE+EN placeholder values server-side (never purchase prices).
- No server-side sending ("mail program only"): opens `mailto:` / `wa.me` links, then `logMessage` records an EMAIL/WHATSAPP activity, re-checks consent server-side and moves NEW leads to CONTACTED.
- Consent rules (`checkConsent`, tested): email needs an address; marketing email needs email consent (UWG §7); WhatsApp always needs WhatsApp consent. Leads have their own consent fields, copied on conversion.
- After schema changes restart `npm run dev` – the cached Prisma client in dev does not pick up new models.

## Moving to PostgreSQL (production)
Change `provider` in `prisma/schema.prisma` to `postgresql`, swap the adapter in `src/lib/db.ts` + `prisma/seed.ts` to `@prisma/adapter-pg`, set `DATABASE_URL`, run `prisma migrate dev`. Consider adding `mode: "insensitive"` to `contains` searches.
