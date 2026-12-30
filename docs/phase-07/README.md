# PostMitra Phase 07 - AI-Powered Social Media Management

## Phase status

**Approved scope - 07A implementation in progress**

No Phase 07 feature is implemented. This document is the required technical scope and discovery record. Implementation must not start until the user approves this scope or an explicitly revised scope.

## 1. Existing implementation audit

Phases 01-06 are implemented and verified:

- Phase 01: Next.js App Router, TypeScript, Tailwind, dashboard, responsive UI primitives.
- Phase 02: Windows port selection, cross-drive development mirrors, startup reliability.
- Phase 03: SQLite accounts/sessions, signup/login/logout, protected routes, scrypt password hashing.
- Phase 04: Reel/post/poster draft CRUD, edit/delete, My Creations, user ownership.
- Phase 05: Profile view/update and password change.
- Phase 06: Draft/Scheduled/Archived content planning, calendar, rescheduling, status history, real metrics.

Existing security controls include HttpOnly/SameSite/Lax/production-Secure cookies, same-origin mutation checks, SQLite persistent login/password lockouts, prepared SQLite statements, and owner-scoped content APIs.

Existing SQLite tables:

- `users`
- `sessions`
- `security_attempts`
- `creations`
- `creation_status_history`

Existing runtime:

- Next.js 15.5.31
- React 19
- TypeScript
- Tailwind CSS
- better-sqlite3
- SQLite WAL mode
- Existing PostCSS and selector-parser overrides

## 2. Phase 07 objective

Transform PostMitra into an AI-assisted, provider-connected social content management platform while preserving the existing SQLite architecture and completed workflows.

Phase 07 is divided into sub-phases so external credentials and provider approvals do not block independently testable local work.

No provider is selected or activated in this proposal.

## 3. Sub-phase plan

| Sub-phase | Scope | Recommended start | External approval |
|---|---|---|---|
| 07A | AI content generation | After provider selection | AI API account and credentials |
| 07B | Media library and poster design | Before external integrations | Optional local storage or approved object storage |
| 07C | Social account OAuth | After provider selection | Meta/LinkedIn developer applications |
| 07D | Social publishing | After OAuth approval | Platform API access and permissions |
| 07E | Advanced calendar | After 07A-07D interfaces exist | None for local planning |
| 07F | Analytics and reports | After publishing is stable | Platform analytics permissions |
| 07G | Subscription and billing | Independently after provider selection | Razorpay or Stripe merchant account |
| 07H | Unified dashboard, notifications, background jobs | After core entities and publishing jobs exist | Queue/provider decision |
| 07I | Security, integration testing, and production readiness | Final sub-phase | Deployment/backup/provider credentials |

## 4. Module requirements

### 07A - AI content generation

Features:

- Captions, post descriptions, Instagram/Facebook/LinkedIn copy.
- Hashtags and keyword suggestions.
- Multiple variations.
- Reels scripts and promotional copy.
- Professional, friendly, promotional, informative, engaging, and creative tones.
- Short, medium, and long length options.
- Regenerate, edit, save to My Creations, and schedule.

Provider-independent architecture:

- A server-side AI interface independent of UI code.
- Provider adapter selected by environment variable.
- One provider implementation at a time.
- API keys remain server-only.
- Configured provider status returned safely.
- Timeout, retry, rate-limit, usage-limit, and provider-error handling.
- Per-user usage records.

Candidate providers require approval:

- OpenAI-compatible API.
- Google Gemini.
- Another provider selected explicitly by the project owner.

No provider is chosen in this proposal.

### 07B - Media library and poster designer

Features:

- JPG/JPEG/PNG/WebP upload.
- Server-side type, MIME, size, and image validation.
- User-specific media library.
- Image preview and deletion.
- Media selection for content drafts.
- Editable poster templates.
- Heading, description, CTA, brand colors, fonts, cropping/resizing.
- Platform dimensions.
- PNG/JPG export.
- Attach media to scheduled drafts.

Storage decision:

- Local filesystem storage is the least disruptive initial implementation.
- Production object storage must be approved before deployment.
- Private signed URLs or server proxying should be used for private media.

Candidate storage provider:

- Local server storage initially.
- S3-compatible storage as a future approved option.

No storage provider or third-party dependency is selected.

### 07C - Social account OAuth

Platforms:

- Instagram.
- Facebook Pages.
- LinkedIn.

Requirements:

- Official OAuth authorization only.
- Server-side state and PKCE where supported.
- Encrypted token storage.
- Token expiry/refresh handling.
- Multiple account support where platform policy allows.
- Disconnect and permission-expiry handling.
- Owner-scoped account records.

Required external setup:

- Meta developer application.
- Instagram account/product permissions.
- Facebook app and Page permissions.
- LinkedIn developer application and approved scopes.
- HTTPS redirect URLs.
- Environment variables for client IDs, secrets, callbacks, and encryption keys.

No Meta or LinkedIn account, credential, or approval is assumed.

### 07D - Social publishing

Features:

- Immediate publication.
- Future scheduling.
- Text and supported image formats.
- Single/multiple account selection.
- Pre-publish preview.
- Retry and duplicate prevention.
- Cancel scheduled publishing.
- Publishing history and platform post IDs/URLs.
- Draft/Scheduled/Publishing/Published/Failed/Archived statuses.
- Confirmed Published status only after provider success.

Architecture:

- Durable publishing jobs in SQLite first.
- Idempotency keys per account/publication.
- A reliable worker appropriate for deployment.
- No in-memory-only production scheduler.

External approvals:

- Platform API access.
- Review/app permissions.
- Sandbox/test accounts.

Fallback behavior must be documented for unsupported formats.

### 07E - Advanced content calendar

Features:

- Month/week/day views.
- Platform/account filtering.
- Status filtering.
- Drag-and-drop rescheduling.
- Scheduled item editing/cancel.
- Publishing failures and success history.
- User time zone display.
- Conflict and invalid-schedule validation.
- Integration with AI, media, social accounts, and publishing jobs.

This sub-phase extends Phase 06 rather than replacing it.

### 07F - Analytics and performance reports

Features:

- Published post count.
- Reach, impressions, engagement, likes, comments, shares, clicks.
- Follower growth.
- Engagement rate.
- Platform/post performance.
- Date ranges and account filters.
- Charts and downloadable CSV/PDF reports.

Data rules:

- No invented metrics.
- No sample data represented as real.
- Missing metrics labeled unavailable.
- Store source, sync time, and API restrictions.

External permissions depend on platform APIs and approval.

### 07G - Payment and subscription management

Features:

- Free and paid plans.
- Monthly/annual billing.
- Upgrade/downgrade/cancellation/renewal.
- Checkout and payment status.
- Billing history.
- Invoice download.
- Plan-based limits.

Potential gateway providers:

- Razorpay.
- Stripe.

Provider selection is not approved.

Requirements:

- Server-side webhook verification.
- Never trust client success.
- No card/CVV storage.
- Idempotent payment records.
- Real collection disabled until merchant credentials and sandbox validation exist.

### 07H - Unified dashboard, notifications, and background jobs

Features:

- Connected account totals.
- Draft/scheduled/published/failed totals.
- Upcoming publication list.
- AI usage.
- Media usage.
- Subscription usage.
- Social performance summary.
- Notifications.
- Publishing retry jobs.
- Token monitoring.
- Analytics sync jobs.
- Payment webhook jobs.
- Job history and failure monitoring.

Queue decision requires approval:

- Initial SQLite-backed job queue.
- External Redis/BullMQ or cloud worker as a later deployment choice.
- No external queue dependency before approval.

### 07I - Security, integration testing, and production readiness

Requirements:

- OAuth state and redirect validation.
- Encrypted token storage.
- Strict ownership and authorization.
- Server-side validation.
- Upload validation.
- Rate limiting.
- CSRF/same-origin protections.
- Secure cookies.
- Payment webhook verification.
- Audit logs.
- Structured logging.
- Backup/recovery strategy.
- Deployment documentation.

## 5. Proposed technical architecture

Recommended server boundaries:

- Existing Next.js App Router server routes.
- Existing SQLite singleton data layer.
- Domain modules for AI, media, social accounts, publishing, analytics, billing, jobs, and notifications.
- Provider adapters behind interfaces.
- No API keys in client code.
- Background jobs as durable database records.

Provider-independent interfaces:

- `AIProvider`
- `OAuthProvider`
- `PublishingProvider`
- `AnalyticsProvider`
- `PaymentProvider`
- `StorageProvider`
- `NotificationProvider`

## 6. Database changes

Preserve all existing tables and records.

Proposed entities:

### `media_assets`

- ID.
- User ID.
- File name/type/size.
- Storage key/path.
- Width/height.
- Thumbnail key.
- Created/updated timestamps.

### `social_accounts`

- ID.
- User ID.
- Platform.
- External account ID.
- Display name.
- Status.
- Encrypted access/refresh token references.
- Token expiry.
- Raw metadata JSON.
- Timestamps.

### `oauth_states`

- State.
- User ID.
- Provider.
- Redirect URI.
- PKCE/verifier reference.
- Expiry.
- Status.

### `publishing_jobs`

- ID.
- User ID.
- Creation ID.
- Social account IDs JSON or normalized join table.
- Payload snapshot.
- Status.
- Idempotency key.
- Scheduled time.
- Attempt count.
- Next retry time.
- Error details.
- Timestamps.

### `publishing_history`

- Job ID.
- Account ID.
- Platform.
- Platform post ID.
- Post URL.
- Status.
- Response metadata.
- Error.
- Timestamp.

### `ai_usage`

- ID.
- User ID.
- Provider.
- Model.
- Operation.
- Input/output usage.
- Estimated cost.
- Success/error.
- Timestamp.

### `analytics_snapshots`

- ID.
- User/account/post ID.
- Metric name.
- Metric value.
- Source.
- Sync time.
- Raw/provider metadata.

### `subscriptions`

- ID.
- User ID.
- Provider.
- Provider subscription ID.
- Plan.
- Status.
- Period start/end.
- Cancel-at-period-end.
- Timestamps.

### `payments`

- ID.
- User ID.
- Provider.
- Provider payment ID.
- Amount/currency.
- Status.
- Idempotency key.
- Webhook event IDs.
- Timestamps.

### `invoices`

- ID.
- User ID.
- Payment ID.
- Invoice number.
- URL/path.
- Status.
- Timestamps.

### `notifications`

- ID.
- User ID.
- Type.
- Title/message.
- Read status.
- Link.
- Timestamps.

### `audit_logs`

- ID.
- User ID.
- Action.
- Entity type/ID.
- Before/after JSON.
- IP/session metadata.
- Timestamp.

## 7. Proposed API routes

Representative routes, subject to approval:

### AI

- `GET /api/ai/config`
- `POST /api/ai/generate`
- `POST /api/ai/regenerate`
- `GET /api/ai/usage`

### Media

- `POST /api/media/upload`
- `GET /api/media`
- `GET /api/media/[id]`
- `DELETE /api/media/[id]`
- `POST /api/posters/export`

### Social accounts

- `GET /api/social/accounts`
- `GET /api/social/[provider]/authorize`
- `GET /api/social/[provider]/callback`
- `DELETE /api/social/accounts/[id]`
- `POST /api/social/accounts/[id]/refresh`

### Publishing

- `POST /api/publishing/preview`
- `POST /api/publishing/publish`
- `POST /api/publishing/schedule`
- `POST /api/publishing/[id]/cancel`
- `POST /api/publishing/[id]/retry`
- `GET /api/publishing/history`

### Calendar

- `GET /api/calendar`
- `GET /api/calendar?view=month|week|day`
- `PUT /api/calendar/[id]/reschedule`

### Analytics

- `POST /api/analytics/sync`
- `GET /api/analytics/overview`
- `GET /api/analytics/posts`
- `GET /api/analytics/accounts`
- `GET /api/analytics/export?format=csv|pdf`

### Billing

- `GET /api/billing/plans`
- `GET /api/billing/subscription`
- `POST /api/billing/checkout`
- `POST /api/billing/webhooks/[provider]`
- `POST /api/billing/cancel`
- `GET /api/billing/invoices`

All routes require authentication except provider callbacks and verified webhooks. OAuth callbacks and webhooks require provider-specific verification and state/signature validation.

## 8. UI pages

- `/dashboard`
- `/dashboard/ai`
- `/dashboard/creations`
- `/dashboard/media`
- `/dashboard/poster/[id]`
- `/dashboard/social/accounts`
- `/dashboard/publishing`
- `/dashboard/calendar`
- `/dashboard/analytics`
- `/dashboard/billing`
- `/dashboard/settings`

Required states:

- Loading.
- Empty.
- Success.
- Validation.
- Provider-not-configured.
- Permission unavailable.
- Retry/failure.
- External-sandbox-only status.

## 9. External dependencies and credentials

Before implementation, the project owner must supply and approve:

- AI provider account/API key and model policy.
- Meta developer account and app.
- Meta OAuth client credentials and Instagram/Facebook Page permissions.
- LinkedIn developer account and OAuth credentials/scopes.
- Razorpay or Stripe account and sandbox credentials.
- Payment webhook secret and HTTPS callback URL.
- Media storage decision and credentials if cloud storage is required.
- Analytics permission scope.
- Background worker deployment provider if cloud queueing is required.
- Encrypted token-key environment variable.

Environment variables must be server-only unless explicitly public.

## 10. Security requirements

- OAuth state and callback validation.
- Token encryption at rest.
- No provider secrets in browser bundles or logs.
- Webhook signatures and replay protection.
- Idempotent payment and publishing operations.
- User ownership on every record and route.
- Server-side file type/MIME/size validation.
- Safe storage paths and private URL handling.
- Same-origin mutation protection.
- Existing login/password lockouts preserved.
- Audit logs for critical operations.
- Structured error logging without secrets.
- Structured backup and restore procedure.
- Explicit sandbox-only external integration claims.

## 11. Migration strategy

- Add Phase 07 tables with `CREATE TABLE IF NOT EXISTS`.
- Add columns to existing tables only when unavoidable.
- Preserve `users`, `sessions`, `security_attempts`, `creations`, and `creation_status_history`.
- Add foreign keys and indexes.
- Test migrations twice on a copy.
- Back up the SQLite file before migration.
- Use foreign-key checks after migration.
- Document PostgreSQL migration requirements without switching databases in Phase 07 without approval.

## 12. Testing strategy

### Automated

- Unit tests for provider adapters.
- API route tests.
- OAuth state/callback tests.
- Upload/MIME/size/security tests.
- Publishing duplicate-prevention tests.
- Publishing retry tests.
- Webhook signature and replay tests.
- Analytics validation tests.
- Billing state-machine tests.
- Migration/backup tests.
- Cross-user access tests.
- Password/lockout/account regressions.

### External provider verification

- AI provider sandbox account.
- Meta test app and test Page/account.
- LinkedIn sandbox/test environment if available.
- Razorpay/Stripe test mode and webhooks.
- Real provider publishing verified only against approved test accounts.

### Browser

- 1440x900, 768x1024, 390x844.
- OAuth connected/disconnected states.
- Publishing preview and status.
- Calendar rescheduling.
- Media upload and deletion.
- Poster editor/export.
- Analytics unavailable states.
- Billing test checkout without real collection.
- Keyboard and accessibility checks.

## 13. Acceptance criteria

### Provider-independent phases

- Feature works without the provider until provider configuration is required.
- Clear not-configured errors are shown.
- No secret appears in browser/network UI logs.

### AI

- Provider adapter test passes.
- Generated content can be edited and saved.
- Usage records are accurate.
- Provider failures return safe, meaningful errors.

### Media/poster

- Unsupported files are rejected.
- Size limits are enforced.
- Other users cannot access private media.
- Exported image format and dimensions are correct.

### OAuth/publishing

- OAuth state and callback validation pass.
- Tokens are not exposed.
- Test publishing receives provider-confirmed success.
- No success is claimed without provider confirmation.
- Duplicate publishing is prevented.
- Retry/cancel behavior passes.

### Analytics

- Only provider-supplied metrics are displayed.
- Missing metrics are labeled unavailable.
- Source and sync time are visible.

### Billing

- Test checkout passes.
- Webhook signatures pass.
- Duplicate webhook events do not change billing twice.
- No real charge occurs until merchant mode is explicitly enabled.

### General

- Lint, typecheck, tests, build, npm audits, and git diff checks pass.
- Existing Phase 01-06 flows remain functional.
- Existing database records are preserved.
- No horizontal overflow at required viewports.

## 14. Estimated development effort

Estimate ranges assume approved providers and credentials:

| Sub-phase | Effort |
|---|---|
| 07A AI | Medium |
| 07B Media/Posters | High |
| 07C OAuth | High |
| 07D Publishing | High |
| 07E Advanced Calendar | Medium |
| 07F Analytics | High |
| 07G Billing | High |
| 07H Dashboard/jobs/notifications | High |
| 07I Security/production readiness | High |

Potential delivery:

- Provider-independent planning/media foundation: 2-4 weeks.
- OAuth/publishing: 3-6 weeks.
- Analytics/billing: 3-5 weeks each.
- Reliability/security/documentation: 2-4 weeks.
- Actual duration depends on platform approval and credential availability.

## 15. Implementation dependencies

1. Provider selection.
2. External developer account approval.
3. Merchant account approval.
4. HTTPS callback/domain availability.
5. Media storage decision.
6. Queue/deployment decision.
7. PostgreSQL decision if the SQLite architecture becomes insufficient.
8. Subscription plan and usage-limit decisions.
9. Poster template/design requirements.

## 16. Risks and blockers

- Social provider API review and permissions.
- OAuth callback and domain configuration.
- Platform publishing format restrictions.
- AI provider cost/rate limits.
- Media storage growth.
- Webhook reliability.
- Payment regulatory/compliance requirements.
- SQLite scalability for large production queues.
- SQLite single-process background worker limitations.
- Analytics metrics not available for every account/API scope.
- Dependency and framework migration risk.

## 17. Features reserved for future approval

- Real publishing.
- AI provider integration.
- OAuth account connections.
- Analytics synchronization.
- Payment collection.
- Cloud media storage.
- Team workspaces.
- Advanced role permissions.
- External queue services.
- PostgreSQL migration.
- Email notifications.
- Push notifications.

## 18. Phase 07A implementation report

### Status

**Partially completed / provider execution blocked**

Independently testable 07A functionality is implemented. Actual provider calls remain blocked until `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL` are supplied.

### Implemented

- Provider-independent server-side AI service interface.
- Configurable provider name/model metadata.
- OpenAI-compatible chat-completions adapter.
- Platform, tone, length, and variation controls.
- 45-second provider timeout.
- Rate-limit, authentication, timeout, unavailable, and invalid-response handling.
- Owner-scoped AI usage table and usage endpoint.
- AI usage dashboard.
- Generated variation editing, copy, reset, and save-to-My-Creations actions.
- Clear unconfigured-provider error.

### Environment variables

- `AI_PROVIDER`
- `AI_API_URL`
- `AI_API_KEY`
- `AI_MODEL`

These values must remain server-side and must not be added to browser-exposed variables.

### Verified

- Lint passed.
- Typecheck passed.
- 23 automated tests passed.
- Production build passed.
- AI Studio renders with provider-not-configured status.
- Generation request returns HTTP 503 with `AI_PROVIDER_NOT_CONFIGURED`.
- Usage record is written for failed provider attempts.
- Existing account/content routes remain available.

### Provider-dependent blocker

No AI provider credentials or sandbox were supplied. Actual generation, provider response parsing against a live account, token usage, and provider rate-limit behavior are not verified.

### Next sub-phase

Phase 07A is complete for the independent implementation and blocked only for live provider verification. The next sequential sub-phase is 07B, but implementation should proceed only after reviewing unresolved 07A provider concerns.

## 19. Overall Phase 07 status

**In Progress**

- Phase 07A: Partially completed / provider execution blocked.
- Phase 07B-07I: Pending/blocked on approval and dependencies.
