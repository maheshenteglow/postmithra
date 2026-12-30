# Phase 05 - Account Profile and Workspace Management

## Official specification status

No official Phase 05 specification, roadmap entry, acceptance criteria, or feature list exists in the repository.

No Phase 05 requirements should be invented or silently substituted.

## Assessment

The existing architecture supports:

- Next.js App Router routes and protected dashboard pages.
- SQLite accounts, sessions, and user-owned content.
- Authenticated content create, list, read, update, and delete APIs.
- Responsive dashboard and generator forms.

## Approved scope

**Phase 05 objective: Account Profile and Workspace Management**

This scope uses existing Next.js, SQLite, authentication, and dashboard patterns. It does not add AI generation or an external provider.

## Phase 05 objectives

1. Let an authenticated user view and update their own profile.
2. Let an authenticated user change their password securely.
3. Provide a workspace settings page with account identity and security information.
4. Use SQLite persistence without altering existing accounts or sessions.
5. Keep all account operations protected and owner-scoped.

## Proposed modules and features

### Profile view and edit

- Display name and email.
- Edit display name.
- Prevent duplicate or invalid email values.
- Persist profile changes to SQLite.
- Refresh the dashboard account menu after a profile update.

### Password change

- Require the current password.
- Require a new password with existing validation rules.
- Require confirmation matching the new password.
- Hash the new password with the existing `scrypt` implementation.
- Never expose or return password values or hashes.
- Preserve the current session after a successful password change.

### Account and workspace settings

- Add `/dashboard/settings`.
- Add a "Settings" navigation item.
- Show workspace/account summary.
- Show a clear but non-sensitive account status.
- Reuse existing cards, inputs, buttons, badges, and responsive layout.

### Optional session-management view

- Show active session count or current session status.
- Allow logout from all devices only if explicitly approved.
- Do not implement account deletion or session-wide revocation unless approved.

## User workflows

1. Open `/dashboard/settings` while authenticated.
2. Load the current account profile.
3. Edit and save the display name.
4. Display success or validation feedback.
5. Enter current password, new password, and confirmation.
6. Submit the password change.
7. Display success and keep the current session valid.
8. Attempt invalid or unauthorized profile operations and receive a safe error.
9. Refresh the settings page and verify persisted profile data.
10. Access settings without authentication and verify redirect to login.

## Frontend requirements

- Reuse the existing dashboard shell and UI primitives.
- Add responsive settings and password forms for desktop and mobile.
- Add loading, success, validation, and error states.
- Prevent duplicate submissions.
- Provide accessible labels and status alerts.
- Preserve existing navigation and account menu behavior.
- Verify no horizontal overflow at 390 x 844.

## Backend requirements

- Server-side session authentication for every settings operation.
- User identity from the current session, never from a client-supplied user ID.
- Timing-safe password verification.
- Existing `scrypt` salt and hash format.
- Explicit database error handling.
- Input validation for name, email, and password fields.
- Consistent JSON error responses.
- No public account lookup endpoints.

## Database changes

No unnecessary schema migration is required for profile display-name updates if the existing `users.name` and `users.email` columns are sufficient.

Required checks:

- Add a unique/case-insensitive email constraint if email editing is included.
- Otherwise, keep email read-only and do not change the schema.
- Password updates change only `password_salt` and `password_hash`.
- Preserve the existing `users`, `sessions`, and `creations` records.
- Add indexes only if an approved email-update workflow creates a concrete need.

## API proposal

- `GET /api/account/profile`
- `PUT /api/account/profile`
- `PUT /api/account/password`

These routes are conditional on explicit approval of the profile scope.

## Third-party integrations

- None proposed.
- No AI provider.
- No OAuth provider.
- No email service.
- No external identity service.

## Dependencies

- Existing Next.js and React.
- Existing SQLite and `better-sqlite3`.
- Existing Node `crypto.scryptSync`.
- Existing UI components and Tailwind design system.
- No new application dependency unless the approved requirements specifically demand it.

## Acceptance criteria

### Profile

- Authenticated profile data loads successfully.
- Another user cannot change or retrieve the user's profile.
- Invalid names are rejected.
- Valid name changes persist after restart and refresh.
- Dashboard account menu reflects the updated name.

### Password

- Incorrect current password is rejected.
- Invalid new password or mismatch is rejected.
- Successful password change updates the SQLite hash and salt.
- Plain-text passwords are not stored or returned.
- The old password no longer authenticates.
- The new password authenticates successfully.
- The current session remains valid after password change.

### Settings UI

- Desktop, tablet, and 390 x 844 mobile layouts display correctly.
- Loading, success, validation, and error states are visible.
- Unauthenticated users are redirected.
- Existing dashboard navigation remains functional.

### Regression

- `npm run lint` passes.
- `npm run typecheck` passes.
- All automated tests pass.
- `npm run build` passes.
- Phases 01-04 browser workflows remain functional.
- Existing database records are preserved.

## Estimated complexity

- Profile form and API: Low to medium.
- Password change and security handling: Medium.
- Settings UI and account-menu refresh: Low.
- Session/profile integration tests: Medium.
- Overall: Medium.

## Features intentionally excluded

- AI-assisted content generation.
- OpenAI, Gemini, or another AI provider.
- OAuth or external identity providers.
- Email verification.
- Password reset by email.
- MFA.
- Account deletion.
- Cross-device logout.
- Social publishing.
- Image uploads.
- Download/export.

## Why this is recommended after Phase 04

Phase 04 established persistent, user-owned content and editing. Account settings is the smallest secure, independently useful next phase that builds directly on the existing identity model without inventing an external provider or adding AI/provider dependencies.

## Implementation status

### Completed

- Authenticated profile retrieval.
- Display-name persistence through SQLite.
- Secure current-password verification.
- Password salt/hash rotation using `scrypt`.
- Password confirmation and mismatch validation.
- `/dashboard/settings` responsive interface.
- Settings navigation and account-menu entry.
- Loading, success, and error states.
- Profile/password API authentication and owner scoping.
- 390 x 844 mobile verification.
- Unauthenticated settings redirect.

### Verification

- Profile update browser flow passed.
- Password change browser flow passed.
- Old password login returned HTTP 401.
- New password login passed.
- Unauthenticated profile API returned HTTP 401.
- SQLite profile and password persistence tests passed.
- Session records remained valid and no account/session records were recreated.
- Same-origin validation protects authentication, account, and content mutations.
- Login and password-change attempts now persist in SQLite for a 15-minute window and lockout.
- Login and password-change protection survives server restarts and is tested against separate persistent keys.

## Files created

- `src/app/api/account/profile/route.ts`
- `src/app/api/account/password/route.ts`
- `src/app/dashboard/settings/page.tsx`
- `src/components/dashboard/settings-form.tsx`
- `scripts/phase05.test.mjs`

## Files modified

- `src/lib/auth.ts`
- `src/components/dashboard/navigation-links.ts`
- `src/components/dashboard/account-menu.tsx`
- `package.json`

## Acceptance status

**Overall: COMPLETED / ACCEPTED**

All approved Phase 05 account profile and workspace management features are implemented and verified. AI-assisted generation and other excluded integrations remain unimplemented.
