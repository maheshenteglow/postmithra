# Phase 03 - Authentication and User Accounts

## Assessment

Phase 03 scope was confirmed as **Authentication and user accounts**.

No separate provider or acceptance-criteria document exists for Phase 03. The implementation uses the existing Next.js architecture and a local SQLite database rather than inventing an external identity provider.

Existing documentation establishes these boundaries:

- Phase 01 excluded authentication, database access, AI requests, uploads, publishing, and payments.
- Phase 02 excluded application features and only delivered development reliability.
- The environment file reserves credentials for future Supabase and AI integrations.
- No external credentials or database credentials are required for the local Phase 03 implementation.

## Objectives

1. Allow a visitor to create a local account.
2. Allow the account holder to sign in and sign out.
3. Protect dashboard routes from unauthenticated access.
4. Use responsive, accessible forms consistent with the Phase 01 design system.
5. Preserve password and session safety boundaries in code.
6. Document the MVP boundary and any verification blockers.

## Implementation status

### Completed

- Added server-side account creation and login API routes.
- Added secure password hashing with Node `crypto.scryptSync`.
- Added randomized persistent session IDs stored in SQLite and an HttpOnly, `SameSite=Lax` cookie.
- Added a local SQLite database at `data/postmitra.sqlite`.
- Added unique, case-insensitive email storage and duplicate-registration rejection.
- Added logout and current-session API routes.
- Added name, email, and password validation.
- Added `/login` and `/signup` pages with loading, error, password visibility, and navigation states.
- Added account identification and sign-out control in the dashboard header.
- Added server-side dashboard protection through `DashboardShell`.
- Redirects authenticated users away from login and signup pages.
- Preserved all existing dashboard routes and Phase 02 launcher behavior.

### Not included

- No external account provider or OAuth integration.
- No email verification, password reset, MFA, account recovery, or role system.
- No CSRF framework is currently added; the session cookie uses `SameSite=Lax`.

### Pending

- External account provider or database integration.
- Persistent accounts and sessions.
- Production deployment security review.
- Automated account-flow tests.
- Browser smoke verification for signup, login, logout, validation, and redirect behavior.

## Files created

- `src/lib/auth.ts`
- `src/lib/database.ts`
- `scripts/auth.test.mjs`
- `src/app/api/auth/signup/route.ts`
- `src/app/api/auth/login/route.ts`
- `src/app/api/auth/logout/route.ts`
- `src/app/api/auth/me/route.ts`
- `src/app/login/page.tsx`
- `src/app/signup/page.tsx`
- `src/components/auth/auth-form.tsx`
- `src/components/dashboard/account-menu.tsx`
- `docs/phase-03/README.md`

## Files modified

- `src/components/dashboard/dashboard-shell.tsx`
- `README.md`
- `package.json`
- `package-lock.json`
- `.gitignore`
- `src/app/layout.tsx`
- `src/app/globals.css`
- `tailwind.config.ts`

## Security and persistence boundaries

- Passwords are hashed with a unique random salt and `scrypt`, never stored in plain text.
- Session tokens are random and stored in HttpOnly cookies.
- The cookie is marked `Secure` in production.
- Accounts and sessions persist in SQLite at `data/postmitra.sqlite`.
- `POSTMITRA_DB_PATH` can override the database location.
- Database files are excluded from Git.
- No API key, database credential, or service-role secret is required or exposed.
- Expired sessions are removed during session lookup.
- Logout deletes the persistent session and clears the cookie.

## Verification

### Passed

- `npm run lint`
- `npm run typecheck`
- `npm test`: 11 tests passed (2 SQLite/auth tests and 9 Phase 02 runtime tests)
- `npm run build`: Passed
- Development server: Started successfully on port 3003 and remained Ready
- Browser signup: Passed
- Browser account created: Passed
- Browser dashboard access: Passed
- Browser refresh session persistence: Passed
- Browser logout: Passed
- Post-logout dashboard redirect to `/login`: Passed
- Browser invalid credential error: Passed
- Browser valid credential login: Passed
- Restart persistence: Passed by API login and `/api/auth/me`
- Duplicate registration: Browser and HTTP 400 passed with `An account with this email already exists.`; automated SQLite uniqueness test passed
- Mobile dashboard viewport: Verified at 390x844

### Root causes resolved

- The development startup timeout was caused by the same verification state using stale runtime attempts and the external `next/font/google` build/download path. The server now starts successfully after removing external font downloads.
- The production font failure was resolved by replacing `next/font/google` imports with local/system font fallbacks.
- In-memory account and session state was replaced with SQLite.

## Acceptance status

**Overall: COMPLETED / ACCEPTED**

Signup, login, logout, persistent account storage, persistent sessions, protected-route redirects, invalid credentials, duplicate registration, lint, typecheck, automated tests, browser verification, mobile layout, and production build verification have passed.
