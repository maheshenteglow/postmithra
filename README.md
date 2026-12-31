# PostMitra

PostMitra is a responsive social content studio built with the Next.js App Router, TypeScript, Tailwind CSS, SQLite, and the server-side OpenAI Responses API. Authenticated users can generate/edit/save social copy, manage private local image uploads, create/export posters, and continue editing saved drafts.

## Requirements

- Node.js 20.9 or newer
- npm 10 or newer

## Setup

On a standard checkout, install dependencies and start the development server from the project root. If using the Windows low-space junction setup below, follow its dependency guidance before running npm install commands:

```bash
npm ci
npm run dev
```

### Development ports and mirrors

`npm run dev` probes port `3003` first, then `3004`. On Windows it checks the TCP listening table, which includes IPv4 and IPv6 listeners; on other platforms it attempts an IPv6 dual-stack bind. If both ports are occupied, the launcher exits with a clear error and does not stop either listener.

- Primary: [http://localhost:3003](http://localhost:3003), dashboard at [http://localhost:3003/dashboard](http://localhost:3003/dashboard)
- Fallback: [http://localhost:3004](http://localhost:3004), dashboard at [http://localhost:3004/dashboard](http://localhost:3004/dashboard)

When project files and dependencies are on different Windows drives, the launcher mirrors the project into `%LOCALAPPDATA%\PostMitra\dev-<port>`. The primary and fallback ports have separate directories and separate `.next` output; source edits in `src/`, `public/`, and watched root config files are synchronized into the selected mirror.

### Windows low-space workspace

In this Windows workspace, `E:\PostMitra\node_modules` is a junction to a C: drive dependency install; inspect its current target with `(Get-Item .\node_modules).Target`. Avoid running `npm install` or `npm ci` from E: because npm may replace the junction and leave package commands unavailable. The `npm run dev` script detects this cross-drive setup, mirrors source/config files to `%LOCALAPPDATA%\PostMitra\dev-<port>`, and syncs source edits while the server is running. Next.js runs from that C: mirror and writes its `.next` output there. The production build was verified in a same-drive mirror; invoking `next build` directly from E: currently fails on the cross-drive module resolution. If dependencies change, install them on C: and point the project junction to the completed install.

## Available routes

- `/` — landing page
- `/dashboard` — signed-in workspace overview with user-specific metrics and creations
- `/dashboard/reels` — AI-assisted reel script ideas and drafts
- `/dashboard/posts` — AI-assisted post copy and drafts
- `/dashboard/poster` — campaign brief form and designer shortcut
- `/dashboard/ai` — OpenAI-backed social content generation and editing
- `/dashboard/creations` — authenticated saved draft library
- `/dashboard/creations/[id]/edit` — edit a saved content draft
- `/dashboard/media` — private uploaded image library
- `/dashboard/poster-designer` — responsive poster design, preview, export, and draft save
- `/dashboard/calendar` — content planning calendar
- `/dashboard/settings` — profile and password management
- `/dashboard/social-accounts` — Meta and LinkedIn OAuth connections
- `/login` — sign in to the local prototype workspace
- `/signup` — create a local prototype account
- `/api/auth/me` — current account session check
- `/api/auth/signup` — create an account
- `/api/auth/login` — start a session
- `/api/auth/logout` — end a session
- `/api/ai/generate` — authenticated OpenAI Responses API generation
- `/api/social/accounts` — authenticated social account listing
- `/api/social/providers/[provider]/connect` — start Meta or LinkedIn authorization
- `/api/social/providers/[provider]/callback` — provider callback with state validation
- `/api/social/accounts/[id]` — disconnect an owned social account
- `/api/social/accounts/[id]/refresh` — refresh an owned provider token
- `/api/content` — owner-scoped SQLite draft creation and listing
- `/api/media` — authenticated private image upload and listing
- `/api/poster-designs` — save poster metadata and its attached draft

## Foundation design system

- **Typography:** Figtree for headings and DM Sans for body text, self-hosted at build time through `next/font`.
- **Colors:** white surfaces with purple brand shades, canvas, ink, muted text, and border tokens defined in CSS variables and Tailwind.
- **Spacing:** standard Tailwind scale plus `18`, `22`, `30`, and a responsive `page` gutter.
- **Radii:** control, card, and panel radius tokens.
- **Shadows:** card, soft, and brand shadow tokens.
- **Breakpoints:** `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px, and `2xl` 1536px.

## Project structure

- `src/app/` — App Router routes, root layout, metadata, and global styles
- `src/components/ui/` — reusable Button, Input, Select, Card, Badge, and PageHeader components
- `src/components/dashboard/` — dashboard shell, responsive navigation, feature cards, and generator guidance
- `src/lib/` — authentication, SQLite, AI provider, media storage, and creation workflows
- `docs/phase-01/README.md` — detailed Phase 01 scope, setup, decisions, environment, commands, and limitations
- `docs/phase-03/README.md` — Phase 03 authentication implementation assessment, status, and limitations
- `docs/phase-07/README.md` — Phase 07A/07B implementation, data, API, and security notes
- `docs/phase-07a/README.md` — Phase 07A OpenAI Responses integration and verification report
- `docs/phase-07b/README.md` — Phase 07B media library and poster designer implementation report

TypeScript strict mode is enabled. The `@/*` path alias maps to `src/*`. ESLint uses the Next.js Core Web Vitals and TypeScript configurations.

## Environment variables

AI generation reads `AI_PROVIDER`, `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL` on the server only. Configure them in ignored `.env.local`; never use a `NEXT_PUBLIC_` prefix for the key. `AI_API_URL` must be the official `https://api.openai.com/v1/responses` endpoint. `POSTMITRA_MEDIA_DIR` and `POSTMITRA_DB_PATH` optionally select absolute local storage paths; by default media and SQLite are under `data/media` and `data/postmithra.sqlite` in the active app workspace. Port-specific development mirrors keep their own data directories. Do not point concurrently running app processes at the same SQLite file. `.env.example` contains placeholder values only. Keep `.env.local` uncommitted.

Phase 07C Meta/LinkedIn integration variables are server-only: `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, `META_API_VERSION`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `LINKEDIN_REDIRECT_URI`, and `SOCIAL_TOKEN_ENCRYPTION_KEY`. Provider tokens are stored with AES-256-GCM in SQLite. Live connections require provider developer applications and approved/test accounts; no credentials are included in the repository.

## Validation

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit
npm audit --omit=dev
git diff --check
```

For port or startup troubleshooting, inspect listeners without terminating them:

```powershell
Get-NetTCPConnection -State Listen -LocalPort 3003,3004
Invoke-WebRequest http://localhost:3003/dashboard
Invoke-WebRequest http://localhost:3004/dashboard
```

See [Phase 02 development reliability notes](./docs/phase-02/README.md) for the launcher behavior and test coverage.

See [Phase 03 authentication documentation](./docs/phase-03/README.md) for implementation and verification status.

See [Phase 04 content persistence documentation](./docs/phase-04/README.md) for implementation and verification status.

See [Phase 05 account profile documentation](./docs/phase-05/README.md) for implementation and verification status.

See [the complete Phase 01-05 project audit](./docs/PROJECT-AUDIT-PHASE-01-05.md) for technical, security, database, browser, and readiness findings.

See [the comprehensive development phase status](./docs/POSTMITRA-DEVELOPMENT-PHASES.md) for completed and in-progress phase evidence.

See the [Phase 07 roadmap](./docs/phase-07/README.md), [Phase 07A report](./docs/phase-07a/README.md), and [Phase 07B report](./docs/phase-07b/README.md).

On this Windows workspace, dependencies are on C: and the repository is on E:. The production build was verified in a same-drive mirror; invoking Next.js directly from the E: root can fail because of the cross-drive `node_modules` junction.

See [the completed Phase 06 content planning implementation](./docs/phase-06/README.md). It does not provide actual publishing or external integrations.

Security hardening: Next.js `15.5.31`, PostCSS `8.5.35`, selector parser `6.1.6`, same-origin mutation validation, and SQLite-persistent login/password lockouts.

## Current scope and limitations

- Dashboard metrics and recent creations are read from the signed-in user's SQLite records.
- AI generation requires an account with an active session and a valid server-side OpenAI key; usage and errors are recorded per user.
- Uploaded image files are stored outside the static web root and require the owning user's session to access.
- Account, session, draft, media metadata, poster design, and AI usage records are stored in SQLite. Database and media files are ignored by Git.
- Profile names and password credentials are stored through the existing SQLite account schema.
- `/dashboard/settings` provides account profile and password management.
- Social publishing, OAuth connections, Supabase, and billing are not connected in these phases.

See [docs/phase-01/README.md](./docs/phase-01/README.md) for foundation setup and validation notes.