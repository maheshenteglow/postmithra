# PostMitra MVP Foundation

## Phase scope

This phase establishes the responsive Next.js and TypeScript UI foundation for the PostMitra MVP. It includes the dashboard overview, responsive navigation, reusable UI primitives, and preview forms for Reel Idea Generator, Post Content Assistant, and AI Poster Generator.

Authentication, Supabase, OpenAI, persistence, uploads, publishing, and payments are intentionally not implemented.

## Files and responsibilities

- `src/app/page.tsx` — product landing page and dashboard entry point.
- `src/app/layout.tsx` — root document, metadata, and global stylesheet.
- `src/app/globals.css` — shared colors, typography fallbacks, focus visibility, and form/card styles.
- `src/app/dashboard/page.tsx` — dashboard overview with clearly identified sample metrics and creations.
- `src/app/dashboard/reels/page.tsx` — reel brief form preview.
- `src/app/dashboard/posts/page.tsx` — post brief form preview.
- `src/app/dashboard/poster/page.tsx` — poster brief form preview.
- `src/components/ui/button.tsx` — typed button variants and sizes.
- `src/components/ui/input.tsx` — input and textarea primitives.
- `src/components/ui/select.tsx` — styled native select primitive.
- `src/components/ui/card.tsx` — shared card container.
- `src/components/ui/badge.tsx` — status and context badge variants.
- `src/components/ui/page-header.tsx` — reusable page title, description, eyebrow, and optional action.
- `src/components/dashboard/dashboard-shell.tsx` — responsive app shell and top bar.
- `src/components/dashboard/sidebar.tsx` — desktop navigation limited to implemented routes.
- `src/components/dashboard/mobile-navigation.tsx` — scrollable mobile navigation with current-page state.
- `src/components/dashboard/navigation-links.ts` — shared navigation route definitions.
- `src/components/dashboard/feature-card.tsx` — overview links to the three tools.
- `src/components/dashboard/generator-guidance.tsx` — reusable tips and phase-limitations panel.
- `src/lib/utils.ts` — shared class-name merge helper.
- `.eslintrc.json` — Next.js Core Web Vitals and TypeScript ESLint rules.
- `package.json` — scripts and ESLint tooling.
- `README.md` — project setup and phase overview.

## Setup

Requirements: Node.js 20.9+ and npm 10+.

```bash
npm ci
npm run dev
```

The development server uses port `3003`. Open `http://localhost:3003/dashboard`.

## Environment variables

No environment variables are needed to run this phase. The existing `.env.example` contains reserved placeholders:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAI_API_KEY`

The foundation UI does not read these variables. In a later integration, privileged keys must only be used server-side and must never be exposed to the browser.

## Implementation decisions

- Kept the App Router and existing Tailwind color tokens rather than replacing the scaffold.
- Added small, typed UI primitives so dashboard forms share consistent control, focus, and disabled states.
- Reused one navigation definition for the desktop sidebar and mobile navigation; removed links to pages that do not exist yet.
- Used native form controls for baseline keyboard, focus, and screen-reader behavior.
- Kept creation buttons explicitly disabled and documented because no generation endpoint exists.
- Marked dashboard statistics and recent items as demo data; no misleading persistence or AI claims are made.
- Removed remote Google Fonts loading so the UI has a local system-font fallback and does not require an external font request.

## Commands and checks

```bash
npm run lint
npm run typecheck
npm run build
```

Also smoke-check these routes in a browser:

- `http://localhost:3003/`
- `http://localhost:3003/dashboard`
- `http://localhost:3003/dashboard/reels`
- `http://localhost:3003/dashboard/posts`
- `http://localhost:3003/dashboard/poster`

Check navigation at narrow/mobile and desktop widths. The dashboard routes should return successfully, and the navigation links should only target implemented pages.

## Known limitations

- The three generator forms are display-only and do not submit or save input.
- Generate buttons are disabled until a later phase supplies a real server-side integration.
- Dashboard figures and recent creations are static sample content.
- There is no authentication, database, AI integration, media upload, social publishing, or billing.
- A disabled poster-upload placeholder is explanatory only; no file picker is enabled.
- In the current Windows workspace, `E:\PostMitra\node_modules` is junctioned to `C:\PostMitra-install`. Next.js development mode fails when launched across those drive letters, so the verified preview was served from a same-drive C: staging copy. Keep the project and dependencies on the same drive when running the dev server directly from the workspace.
- The pinned Next.js `15.5.6` produced an npm security warning during installation. Upgrade Next.js and its matching ESLint config to a patched release before production deployment; that dependency migration is outside this UI-only phase.

## Next steps

1. Review and approve this foundation phase.
2. Select the next phase and its acceptance criteria before implementation.
3. If an integration phase is approved, design its security and data handling before adding credentials or server routes.
