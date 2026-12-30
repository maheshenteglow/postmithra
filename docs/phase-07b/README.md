# Phase 07B - Media Library and Poster Designer

## Status

**Implemented and locally verified with isolated synthetic users, SQLite, and filesystem storage.**

The verified workflow covered private upload, type/size rejection, image preview, cross-user denial, draft attachments, poster design/export, save/reopen, edit, and local persistence. No existing user database or media directory was used for the browser test.

## Acceptance criteria

- Authenticated JPG/JPEG, PNG, and WebP uploads with server-side signature, extension, MIME, and 10 MiB size validation.
- UUID-based collision-safe private files outside `public/`; metadata stored in SQLite.
- Owner-scoped listing, preview, deletion, search, MIME filtering, and selection.
- Existing images can be attached to posts, reels, and poster drafts.
- Saved drafts retain media relations and reopen with the existing media selected.
- Poster templates support square (1080x1080), portrait (1080x1350), and story (1080x1920), editable text, size, color, alignment, and position.
- PNG/JPG export and JPEG poster persistence; poster design metadata is saved with the poster draft.
- Deleting source/export media clears poster payload references transactionally; foreign keys detach deleted media from draft relations.
- Cross-user file read, delete, content read/update, and attachment attempts are rejected.

## Routes and data model

- `GET/POST /api/media` - list/filter and authenticated upload.
- `GET /api/media/[id]/file` - private, owner-checked image response.
- `DELETE /api/media/[id]` - staged file deletion plus transactional metadata/reference cleanup.
- `POST /api/poster-designs` - save/update an exported poster and poster draft.
- `/dashboard/media` - Media Library.
- `/dashboard/poster-designer` - canvas editor and export.
- Migration 701 adds `media_assets`, `creation_media`, `poster_designs`, `api_rate_limits`, indexes, and owner-composite foreign keys. Existing users, sessions, creations, and AI usage remain preserved.

## Storage and security

Files are stored under the server's private data directory (default `data/media`) using an owner-specific folder and random storage name. The database never returns a local path. File reads require the owning session and include private/no-store caching, `nosniff`, same-origin resource policy, and a restrictive content security policy.

Uploads are limited to 10 MiB each and 30 requests per user per hour. AI generation is limited to 10 requests per user per minute; poster saves are limited to 30 per user per hour. State-changing endpoints check same-origin requests. `.env.example` documents optional absolute `POSTMITRA_MEDIA_DIR` and `POSTMITRA_DB_PATH` paths; `.env.local` remains ignored and unchanged.

The development launcher isolates the 3003/3004 build mirrors. Their default SQLite and media directories are also separate. To keep the same local dataset when switching mirrors, configure absolute `POSTMITRA_DB_PATH` and `POSTMITRA_MEDIA_DIR` values. Do not run multiple app processes concurrently against the same SQLite file.

## Implementation files

- `src/lib/database.ts`, `src/lib/media.ts`, `src/lib/media-storage.ts`, `src/lib/creations.ts`, `src/lib/posters.ts`.
- `src/app/api/media/`, `src/app/api/poster-designs/`.
- `src/app/dashboard/media/page.tsx`, `src/app/dashboard/poster-designer/page.tsx`.
- `src/components/dashboard/media-browser.tsx`, `poster-designer.tsx`.
- `src/components/dashboard/ai-studio.tsx`, `post-draft-form.tsx`, `reel-draft-form.tsx`, `poster-draft-form.tsx`, `edit-creation.tsx`.
- `scripts/phase07b.test.mjs`.

## Test evidence

- Full suite: `npm test` - 30 passed, 0 failed. Coverage includes legacy migration preservation, owner-composite foreign keys, private storage validation/collision handling, owner-scoped draft attachments, poster cleanup, and persistent per-user API limits.
- `npm run lint` passed with two Next.js `<img>` optimization advisories in the private preview UI.
- `npm run typecheck` passed.
- Production `npm run build` passed in the same-drive verification mirror.
- `npm audit` and `npm audit --omit=dev` reported zero vulnerabilities.
- Browser uploaded a valid 64x64 PNG, displayed it, attached it to a generated draft, and reopened that draft with the attachment selected.
- After restarting the isolated server against the same temporary database/media paths, the session, draft, media relation, and private image remained accessible. The draft was edited and saved again after restart.
- Browser rejected invalid image bytes with HTTP 400 and a 10 MiB+1 upload with HTTP 413.
- Browser generated a 1080x1920 poster canvas, exported PNG data, saved the JPEG export and design metadata, and reopened it in Poster Designer with its source image selected.
- Deleting a poster source image cleared its source reference; deleting its exported image preserved the poster draft and editable text while clearing the export reference.
- Cross-user media GET/DELETE and creation GET/PUT returned 404; cross-user attachment returned 400.
- All 10 authenticated dashboard routes returned HTTP 200; direct refresh returned 200. No uncaught browser page errors were observed. Mobile-width checks at 375 CSS pixels showed no horizontal overflow on AI Studio, Media Library, or Poster Designer.
- Browser route changes canceled some prefetched Next.js RSC requests (`ERR_ABORTED`); no page JavaScript errors or failed static-asset loads were observed. 400/413/404 console entries came from the deliberate validation/ownership probes.
- Browser workflow used an isolated temporary database and media directory; database integrity and foreign-key checks passed.

## Known limitations and next steps

- Storage is local and single-host; cloud/object storage, signed cloud URLs, thumbnails, and storage quotas are not implemented.
- `POSTMITRA_MEDIA_DIR` and `POSTMITRA_DB_PATH` should point to stable absolute paths if users must keep data across port-specific development mirrors. Never share one SQLite database between concurrently running servers.
- The image validator checks signatures and declared type/extension but does not transcode or fully decode every upload at ingestion. The browser decodes images for previews and the poster canvas.
- Poster layouts are basic canvas templates, not a full layered design editor. No AI image generation or social publishing is included.
- Deleting an exported poster image preserves the content draft and clears its export reference; the design can be reopened and exported again.
- Direct `npm run build` from the E: project root encounters the existing cross-drive Next.js junction resolution issue. The current source built successfully in a same-drive mirror.

## Commands

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm audit
npm audit --omit=dev
git diff --check
```
