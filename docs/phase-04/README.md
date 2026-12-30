# Phase 04 - Core Content Creation and Persistence

## Phase assessment

No official Phase 04 specification, roadmap entry, tracker, or Excel document exists in the repository. The approved scope was **Core content creation and persistence**.

Phase 04 is limited to:

- Saving reel, post, and poster briefs as drafts.
- Persisting drafts in the existing SQLite database.
- Listing and deleting drafts for the authenticated user.
- Showing saved drafts on the dashboard and in a dedicated creation library.
- Preserving existing authentication, protected routes, and Phase 01/02 UI behavior.

AI generation, image uploads, external providers, publishing, and payments remain out of scope.

## Requirements status

### Completed

- Added an authenticated `creations` SQLite table.
- Added user-owned draft creation, list, detail, and delete operations.
- Added POST, GET, and DELETE content API routes.
- Added save-draft controls to reel, post, and poster forms.
- Added loading, success, empty, validation, and error states.
- Added `/dashboard/creations`.
- Added "My creations" dashboard navigation.
- Replaced sample recent creations with persistent saved drafts.
- Preserved existing account and session behavior.
- Added Phase 04 ownership and persistence tests.
- Added ownership-safe draft editing and a dedicated edit route.
- Added `PUT /api/content/[id]` updates while preserving `created_at`.
- Added My Creations edit links and preloaded reel, post, and poster edit forms.
- Verified update persistence after refresh.

### Pending

- AI output generation.
- Image uploads.
- Publishing or download export.

## Database

The existing `data/postmithra.sqlite` database is preserved. Phase 04 adds:

- `creations`
  - `id`
  - `user_id`
  - `type` (`reel`, `post`, or `poster`)
  - `title`
  - `payload`
  - `status` (`draft`)
  - `created_at`
  - `updated_at`

The table references `users(id)` with cascade deletion and has a user/update-time index. No existing account or session records are recreated or deleted.

## API routes

- `GET /api/content` — list the current user's drafts.
- `POST /api/content` — create a draft.
- `GET /api/content/[id]` — load one user-owned draft.
- `PUT /api/content/[id]` — update one user-owned draft.
- `DELETE /api/content/[id]` — delete one user-owned draft.

All content routes require a valid Phase 03 session. List, detail, and delete operations are scoped to `user_id`.

## Files created

- `src/lib/creations.ts`
- `src/app/api/content/route.ts`
- `src/app/api/content/[id]/route.ts`
- `src/app/dashboard/creations/page.tsx`
- `src/components/dashboard/creation-library.tsx`
- `src/components/dashboard/save-draft-button.tsx`
- `src/components/dashboard/reel-draft-form.tsx`
- `src/components/dashboard/post-draft-form.tsx`
- `src/components/dashboard/poster-draft-form.tsx`
- `scripts/phase04.test.mjs`
- `src/components/dashboard/edit-creation.tsx`
- `src/app/dashboard/creations/[id]/edit/page.tsx`
- `docs/phase-04/README.md`

## Files modified

- `src/lib/database.ts`
- `src/components/dashboard/navigation-links.ts`
- `src/app/dashboard/page.tsx`
- `src/app/dashboard/reels/page.tsx`
- `src/app/dashboard/posts/page.tsx`
- `src/app/dashboard/poster/page.tsx`
- `package.json`
- `README.md`

## Verification

### Passed

- `npm run lint`
- `npm run typecheck`
- `npm test` - 13 tests passed
- `npm run build`
- Development server started successfully on port 3003
- Protected `/dashboard/posts` redirect and authenticated access
- Browser post-draft save
- Browser draft library listing
- Browser draft deletion
- Unauthenticated `/api/content` returned HTTP 401
- Mobile 390x844 layout without horizontal overflow
- SQLite creation persistence and user ownership tests
- Browser create, open edit, update, refresh, and delete flow
- Cross-user read/delete attempts returned 404
- Unauthenticated content API returned 401
- Invalid content ID returned 401 when unauthenticated

## Known limitations

- Saved drafts are briefs, not AI-generated results.
- Editing an existing draft is pending.
- File uploads, generation, publishing, export, and downloads are not implemented.

## Acceptance status

**Overall: COMPLETED / ACCEPTED**

The approved core content-persistence scope is implemented and verified. Phase 05 work was not started.
