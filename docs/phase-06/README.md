# PostMitra Phase 06 - Revised Proposed Content Planning and Workflow

## Purpose

Phase 06 should turn the existing saved-brief system into a practical, provider-free content planning workspace. It should not add AI generation, social-network publishing, payment, or external account connections.

This is a revised planning specification only. No Phase 06 implementation, database migration, dependency, API, or UI change is approved until this document receives explicit final approval.

## Recommended objective

Implement a local-first content planning workflow for authenticated users:

- Schedule reel, post, and poster briefs on a calendar.
- Change draft lifecycle status.
- Search, filter, and organize My Creations.
- Review upcoming scheduled items.
- Replace demo dashboard metrics with real workspace metrics.

## Why this is the recommended next phase

Phase 01 established the dashboard and visual system.
Phase 02 established reliable development startup.
Phase 03 established persistent accounts and sessions.
Phase 04 established user-owned saved drafts.
Phase 05 established account settings.

The next practical step is to make those drafts usable as an operational content plan. A calendar and workflow add more value than an AI or publishing integration because it can be implemented entirely within the existing SQLite architecture and does not require provider approval.

## Proposed modules

### 1. Content status workflow

Preserve the existing `draft` status and existing save/edit workflow.

Add only the statuses required by the approved planning scope:

| Status | Meaning |
|---|---|
| `draft` | Saved content brief that has not been scheduled |
| `scheduled` | User-selected future or present planning time; no publishing claim |
| `archived` | Removed from active planning while retained for history |

The following names are reserved for a future publishing-confirmation phase:

| Reserved status | Meaning |
|---|---|
| `published` | External publishing provider confirmed success |
| `failed` | External publishing provider confirmed failure |

Rules:

- Existing creations default to `draft`.
- A scheduled item remains `scheduled` after its planned time until a later approved publishing integration confirms `published` or `failed`.
- The calendar must not automatically change `scheduled` to `published`.
- `scheduled` requires a valid future or present schedule time.
- `archived` may remain scheduled in the past but is excluded from active calendar views.
- Status transitions are owner-controlled and validated by the server.
- `published` and `failed` are not writable Phase 06 statuses.

### 2. Content calendar

Add `/dashboard/calendar`.

The page should provide:

- Month view by default.
- Previous and next month controls.
- Today control.
- Scheduled creations grouped by calendar date.
- Reel, post, and poster type badges.
- Draft/open/edit actions.
- Empty states for dates without scheduled content.
- Compact mobile month/list behavior with no horizontal overflow.

The calendar is a planning calendar only. It must not imply that content has been published.

### 3. Enhanced My Creations

Extend `/dashboard/creations` with:

- Text search across title.
- Filter by content type.
- Filter by lifecycle status.
- Filter by scheduled date range.
- Sorting by updated date, created date, or scheduled date.
- Clear-filters control.
- Empty and no-results states.
- Pagination or bounded loading if the library grows.

Preserve existing edit and delete actions.

### 4. Creation scheduling fields

Extend each creation edit form with optional planning fields:

- Status.
- Scheduled date.
- Scheduled time.
- IANA time zone.
- Optional channel label.
- Optional internal notes.

Channel labels are local planning labels, not provider connections.

### 5. Status history

Record status changes for auditability:

- Previous status.
- New status.
- Changing user.
- Timestamp.
- Optional note.

No external collaborator or approval-provider integration is proposed.

### 6. Real dashboard metrics

Replace demo/preview dashboard metrics where practical:

- Total saved creations.
- Draft count.
- Scheduled count.
- Archived count.
- Upcoming items for the next seven days.
- Recently updated creations.

Publishing metrics are not shown unless a later approved provider integration has confirmed success or failure:

- Published count is only populated from confirmed publishing records.
- Failed count is only populated from confirmed publishing failures.
- Neither a calendar schedule nor elapsed time changes these counts.

The existing `AI credits left` demo metric remains out of scope unless a separate approved AI/provider phase defines it.

## Proposed user workflows

### Schedule a draft

1. Open an existing reel, post, or poster draft.
2. Choose `scheduled`.
3. Enter date, time, and time zone.
4. Add an optional local channel label and notes.
5. Save.
6. Verify the item appears on `/dashboard/calendar`.
7. Refresh and verify persistence.

### Reschedule or archive

1. Open the scheduled item or My Creations.
2. Edit the date, time, or time zone.
3. Save the updated schedule.
4. Verify the item moved to the correct calendar date.
5. Archive the item to remove it from active planning.
6. Verify it remains accessible in My Creations history.

### Plan and find content

1. Open `/dashboard/calendar`.
2. Navigate by month.
3. Select a date.
4. Open or edit the scheduled item.
5. Use My Creations search/status filters to find the same item.

### Delete a scheduled item

1. Open My Creations or the edit page.
2. Delete the item.
3. Verify it disappears from My Creations, calendar, and dashboard metrics.

## Proposed UI pages and components

### Pages

- `/dashboard/calendar`
- `/dashboard/creations` - enhanced filters and status display
- `/dashboard/creations/[id]/edit` - add status, schedule, channel, and notes fields
- `/dashboard` - real content metrics and upcoming plan

### Components

- Calendar month grid.
- Calendar date/list panel.
- Creation status badge.
- Status-select control.
- Schedule date/time controls.
- Creation filter toolbar.
- Search input.
- Status history list.
- Upcoming creations card.
- Empty calendar state.
- Empty search-results state.

Reuse existing cards, badges, inputs, select controls, page headers, dashboard shell, navigation, and creation forms.

## Proposed SQLite schema changes

No existing table should be recreated or cleared.

Recommended backward-compatible additions:

### `creations`

Add columns only if SQLite migration support is implemented safely:

- `status TEXT NOT NULL DEFAULT 'draft'`
- `scheduled_at INTEGER`
- `timezone TEXT`
- `channel TEXT`
- `notes TEXT`

Existing creations would remain `draft` and have no scheduled date.

Use an application migration step that:

- Uses `CREATE TABLE IF NOT EXISTS` or safe `ALTER TABLE`.
- Adds only missing columns.
- Backfills `status='draft'` for old rows.
- Creates indexes for:
  - `user_id, status`
  - `user_id, scheduled_at`
  - `user_id, updated_at`

### `creation_status_history`

- `id TEXT PRIMARY KEY`
- `creation_id TEXT NOT NULL`
- `user_id TEXT NOT NULL`
- `previous_status TEXT`
- `new_status TEXT NOT NULL`
- `note TEXT`
- `created_at INTEGER NOT NULL`

Foreign keys should reference `creations(id)` and `users(id)` with cascade deletion where appropriate.

Indexes should cover `creation_id, created_at` and `user_id, created_at`.

No database credential or migration framework dependency is proposed unless project scale requires it.

## Proposed API routes

Existing `GET/POST/PUT/DELETE /api/content` and `/api/content/[id]` should be extended rather than replaced.

Proposed additions:

- `GET /api/calendar?from=&to=`
- `GET /api/content?type=&status=&search=&from=&to=&sort=&page=&limit=`
- `PUT /api/content/[id]/status`
- `GET /api/content/[id]/history`

The existing content detail and update routes should accept only the approved planning fields.

## API and validation requirements

- Authentication required for every route.
- User ID derived only from the session.
- Creation IDs scoped to the authenticated user.
- Strict content type, status, date, time zone, channel, note, search, and sort validation.
- Reject impossible or invalid schedules.
- Return 400 for validation errors.
- Return 401 for unauthenticated requests.
- Return 403 for authenticated cross-origin mutation attempts.
- Return 404 for missing or cross-user content.
- Return 500 for unexpected database failures with a generic client-safe message.
- No password, session token, hash, or internal database error disclosure.

## Security requirements

- Preserve HttpOnly, SameSite=Lax, production Secure cookies.
- Preserve SQLite sessions and lockout protection.
- Preserve same-origin mutation guards.
- Apply user ownership checks to calendar, status, history, update, and delete operations.
- Keep status transitions server-validated.
- Escape rendered user content naturally through React.
- Validate calendar range and prevent excessively large ranges.
- Use parameterized prepared statements.
- Cap search text and notes.
- Restrict pagination limits.
- Preserve no cross-user status-history access.

## Provider and integration requirements

No external provider is required for this scope.

No AI provider, social platform, payment provider, cloud object storage, OAuth provider, Redis, or email provider is proposed.

Local implementation only:

- SQLite.
- Existing Next.js API routes.
- Existing session cookies.
- Browser-local time zone selection.
- Server-side local date handling.

If image uploads are desired later, storage and size policy must be approved separately.

## Dependency assessment

Preferred:

- No new runtime dependency.
- Implement calendar presentation with existing React and date utilities from standard JavaScript APIs.
- Reuse existing UI primitives.

Potential dependencies should remain proposals until approval:

- A tested timezone/date library is not required if `Intl.DateTimeFormat` and UTC-safe date handling are sufficient.
- A calendar component library is unnecessary unless the browser-native implementation proves insufficient.

## Acceptance criteria

### Calendar

- Authenticated users can open `/dashboard/calendar`.
- Unauthenticated users are redirected to `/login`.
- Scheduled items appear on the correct local date.
- Rescheduling moves the item to the correct new date.
- Month navigation changes displayed records.
- Today control returns to the current month/day.
- Empty dates display an empty state.
- Mobile month/list layouts have no horizontal overflow.

### Status workflow

- Existing drafts remain `draft`.
- Invalid status transitions are rejected.
- `scheduled` requires a valid date/time.
- `published` and `failed` cannot be set by calendar scheduling.
- Status and updated timestamp persist after refresh and server restart.
- Status history contains only user-owned changes.

### My Creations

- Search is user-scoped.
- Type/status/date filters work together.
- Clear-filters restores the library.
- No-results state is distinct from empty-library state.
- Pagination or list limits prevent unbounded responses.

### Editing and scheduling

- Correct draft loads by ID.
- Cross-user reads and updates return 404.
- Invalid dates and time zones are rejected.
- Scheduling fields persist without changing `created_at`.
- Updating the item changes `updated_at`.

### Delete

- Owner can delete.
- Cross-user deletes return 404.
- Deleted items disappear from calendar, library, history, and metrics.

### Dashboard metrics

- Saved-draft count equals persistent creation count.
- Status counts match database records.
- Upcoming items are limited to the next seven calendar days.
- Published and failed metrics are hidden or zero until an approved publishing provider confirms real outcomes.
- No fabricated, demo, or predicted publishing metrics are shown.
- No demo sample content is presented as persisted data.

### Security

- Every proposed API route requires authentication.
- Every operation is owner-scoped.
- Cross-origin mutations return 403.
- SQL identifiers are parameterized.
- Invalid IDs and malformed bodies receive safe responses.
- Plaintext passwords, session tokens, hashes, and database details are never exposed.

### Regression

- Phases 01-05 lint/type/build/test evidence remains valid.
- Existing account, login, logout, draft CRUD, profile, and password flows continue to work.
- Desktop 1440x900, tablet 768x1024, and mobile 390x844 layouts pass.

## Estimated complexity

| Area | Complexity |
|---|---|
| Safe SQLite migration and status fields | Medium |
| Status history | Medium |
| Scheduling fields and time-zone handling | Medium |
| Calendar month/list UI | Medium to High |
| Filtered My Creations search | Medium |
| Dashboard metrics | Low to Medium |
| Security/API regression | Medium |
| Overall Phase 06 | Medium |

## Features intentionally excluded

- AI copy or image generation.
- AI provider API integration.
- Social account connections.
- Meta, Instagram, Facebook, YouTube, or TikTok integration.
- Actual publishing or auto-posting.
- Payment or subscription billing.
- Image/video upload storage.
- Media optimization or CDN integration.
- Analytics import from external platforms.

## Files created

- `src/app/dashboard/calendar/page.tsx`
- `src/components/dashboard/content-calendar.tsx`
- `src/app/api/calendar/route.ts`
- `src/app/api/content/[id]/status/route.ts`
- `src/app/api/content/[id]/history/route.ts`
- `scripts/phase06.test.mjs`
- `docs/phase-06/README.md`

## Files modified

- `src/lib/database.ts`
- `src/lib/creations.ts`
- `src/app/api/content/route.ts`
- `src/app/api/content/[id]/route.ts`
- `src/app/dashboard/page.tsx`
- `src/components/dashboard/navigation-links.ts`
- `src/components/dashboard/creation-library.tsx`
- `src/components/dashboard/edit-creation.tsx`
- `package.json`
- `README.md`
- Collaborative roles or team workspaces.
- Cross-device logout or device management.
- Email notifications.
- Push notifications.
- External calendar providers.

These features require separate scope approval and provider decisions.

## Database migration safety

Before implementation, a migration plan should:

- Preserve all existing `users`, `sessions`, `creations`, and `security_attempts`.
- Use a backup or copy of the SQLite file for migration testing.
- Detect missing columns rather than recreating tables.
- Backfill old draft status.
- Add indexes only after validating query patterns.
- Verify foreign-key integrity after migration.
- Test migration on an isolated copy.
- Test migration twice for idempotency.

## Testing plan

Automated:

- SQLite migration and backfill tests.
- Status-transition tests.
- Schedule validation tests.
- Ownership tests for every API route.
- Calendar range and timezone tests.
- Status-history tests.
- Search/filter tests.
- Dashboard metric tests.
- Phase 01-05 regression tests.

Browser:

- Calendar navigation.
- Schedule and edit.
- Status changes.
- Search/filter/clear.
- Delete and dashboard count updates.
- Unauthorized route/API behavior.
- 1440x900, 768x1024, and 390x844 layouts.
- Loading, empty, success, and error states.
- Keyboard navigation and basic accessibility.

## Approval decisions required

Before implementation, approve or adjust:

1. Lifecycle statuses: `draft`, `scheduled`, and `archived`; reserved `published`/`failed`.
2. Whether scheduling should include present-time items.
3. Whether channel labels are free text or predefined values.
4. Whether status history is in scope.
5. Whether calendar month view is required.
6. Whether pagination or infinite loading is preferred.
7. Whether dashboard demo metrics may remain outside Phase 06 scope.
8. Whether local planning is explicitly separate from actual publishing.

## Implementation status

### Completed

- Backward-compatible SQLite planning migration.
- Draft, scheduled, and archived status support.
- Planned calendar date/time, channel, and notes fields.
- Status history table and history endpoint.
- `/dashboard/calendar` month navigation and scheduled-item links.
- Rescheduling from draft edit pages.
- My Creations search and type/status filters.
- Real dashboard saved/scheduled/upcoming metrics.
- Owner-scoped calendar, status, history, update, and delete APIs.
- Cross-origin mutation guard preserved.
- Browser create, schedule, reschedule, calendar, delete, and dashboard-count verification.
- 390x844 mobile calendar and navigation verification.

### Not implemented

- `published` and `failed` statuses, which remain reserved for a separately approved publishing-confirmation provider.
- External publishing.
- AI, social integrations, uploads, payments, and analytics providers.

### Verification

- 21 automated tests passed.
- `npm run lint` passed.
- `npm run typecheck` passed.
- `npm run build` passed.
- Browser create, schedule, reschedule, calendar navigation, delete, and dashboard metrics passed.
- Cross-user read and status-update requests returned 404.
- Unauthenticated calendar and content APIs returned 401.
- 390x844 mobile calendar verification passed with no horizontal overflow.
- Existing SQLite data and foreign-key integrity remained intact.
- Synthetic browser-test account and test creation were removed.

## Phase 06 status

**Completed / Accepted**
