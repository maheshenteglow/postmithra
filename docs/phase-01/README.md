# Phase 01 — Project Foundation

## Goal and scope

Establish the PostMitra Next.js App Router, TypeScript, and Tailwind foundation and a reusable white-and-purple UI system. The phase includes font setup, design tokens, responsive breakpoints, ESLint and TypeScript configuration, reusable UI primitives, and the existing dashboard preview.

Authentication, Supabase database access, OpenAI requests, file uploads, publishing, and payments are explicitly out of scope.

## Repository inspection and decisions

- Retained the existing Next.js 15 App Router and React 19 setup instead of scaffolding over working routes.
- Kept existing strict TypeScript mode and the `@/*` alias to `src/*`; made `baseUrl` explicit.
- Reused the current Next.js ESLint plugin/configuration and lint script; excluded generated `next-env.d.ts` from linting.
- Used `next/font/google` for Figtree and DM Sans. Next downloads and self-hosts the requested font assets during build, avoiding a browser-time request to Google Fonts.
- Kept the existing Tailwind CSS plugin and extended its configuration with named PostMitra tokens for colors, spacing, radii, shadows, typography, container sizing, and breakpoints.
- Preserved existing dashboard pages and UI components. Generator actions remain disabled because no AI or persistence behavior is implemented.
- Added no new package dependencies for Phase 01; Next.js provides the font loader and the repository already contains the required Tailwind and ESLint tooling.

## Files and responsibilities

- `package.json` — development, lint, typecheck, and build scripts plus project dependencies.
- `package-lock.json` — reproducible npm dependency lock.
- `tsconfig.json` — strict TypeScript settings, explicit base URL, and `@/*` path alias.
- `tailwind.config.ts` — content paths, responsive breakpoints, container, design tokens, and typography plugin.
- `.eslintrc.json` — Next.js Core Web Vitals and TypeScript ESLint rules.
- `.eslintignore` — excludes generated and dependency files from linting.
- `src/app/layout.tsx` — root metadata and Figtree/DM Sans font loading.
- `src/app/globals.css` — CSS variables for the design system and global base styles.
- `src/components/ui/button.tsx` — typed Button variants and sizes.
- `src/components/ui/input.tsx` — Input and Textarea primitives.
- `src/components/ui/select.tsx` — native Select primitive.
- `src/components/ui/card.tsx` — Card surface primitive.
- `src/components/ui/badge.tsx` — status Badge variants.
- `src/components/ui/page-header.tsx` — reusable PageHeader.
- `src/components/dashboard/` — responsive shell and MVP preview pages.
- `README.md` — project setup, routes, structure, and validation commands.
- `docs/phase-01/README.md` — this phase record.

## Design tokens

### Typography

- Headings: Figtree, weights 400–800.
- Body: DM Sans, weights 400–700.
- Loaded through `next/font/google` with `display: swap`, then exposed as CSS variables and Tailwind font families.

### Colors

Brand purple scale:

| Token | Value |
| --- | --- |
| `brand-50` | `#F4F2FF` |
| `brand-100` | `#EAE7FF` |
| `brand-200` | `#D6D0FF` |
| `brand-300` | `#B9AEFF` |
| `brand-400` | `#9885FF` |
| `brand-500` | `#7657F6` |
| `brand-600` | `#6542E8` |
| `brand-700` | `#5533CC` |
| `brand-800` | `#452BA5` |
| `brand-900` | `#392783` |

Supporting tokens: `canvas #F7F7FC`, `surface #FFFFFF`, `ink #19172B`, `muted #77758A`, and `line #ECEBF3`. CSS stores RGB channels so Tailwind opacity modifiers remain available.

### Spacing, radii, shadows, and breakpoints

- Spacing additions: `18` (4.5rem), `22` (5.5rem), `30` (7.5rem), and responsive `page` gutter (`clamp(1rem, 3vw, 2rem)`).
- Radii: `xl` control radius (0.875rem), `2xl` card radius (1.125rem), `3xl` panel radius (1.5rem), and `4xl` (2rem).
- Shadows: `card`, `soft`, and `brand`.
- Breakpoints: `sm` 640px, `md` 768px, `lg` 1024px, `xl` 1280px, `2xl` 1536px.

## Setup

Requirements: Node.js 20.9+ and npm 10+.

```bash
npm ci
npm run dev
```

The development server prefers port `3003` and falls back to `3004` when it is occupied. See [Phase 02 development reliability](../phase-02/README.md) for port probing, mirror isolation, and troubleshooting.

## Environment variables

No environment variables are required in this phase. `.env.example` lists names reserved for future work:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAI_API_KEY`

These are not read by Phase 01. Privileged credentials must only be used server-side when a later integration is approved.

## Commands and verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Browser smoke-check routes:

- `/`
- `/dashboard`
- `/dashboard/reels`
- `/dashboard/posts`
- `/dashboard/poster`

Confirm navigation at desktop, tablet, and mobile widths. Forms are preview-only; generation controls are intentionally disabled.

## Known limitations

- No authentication, Supabase access, AI generation, saved content, image upload, publishing, or payment behavior exists yet.
- Dashboard stats and recent content are static demo data.
- Figtree and DM Sans are fetched by Next.js during build; builds require access to the font source unless cached.
- In the current Windows environment, the workspace is on E: while `node_modules` is junctioned to C:. Next.js development mode fails across those drive letters. The `npm run dev` script detects this and mirrors source/config files to a port-specific `%LOCALAPPDATA%\PostMitra\dev-<port>` directory, syncing source edits while Next.js runs there.
- The current `E:\PostMitra\node_modules` junction targets `C:\PostMitra-npm-repair-20261210\node_modules`; the E: drive is nearly full. Do not run `npm install` or `npm ci` from E:, because npm can remove/replace the junction and leave `.bin` commands such as ESLint unavailable. For dependency changes, install from a fresh C: directory containing the updated package manifest and lockfile, then point the junction at the completed install.
- The project `.next` directory is junctioned to `C:\PostMitra-next-cache`; this keeps generated development/build output off the nearly full E: drive.
- The pinned Next.js `15.5.6` emitted a security warning during installation. Upgrade Next.js and its matching ESLint config to a patched release before production deployment; framework migration is outside this phase.

## Completion boundary

Phase 01 is complete after lint, typecheck, and production build pass and the preview routes load. Stop here and wait for approval before implementing authentication, database, AI, or any later phase.
