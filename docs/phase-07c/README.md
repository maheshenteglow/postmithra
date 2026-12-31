# Phase 07C - Social Account OAuth

## Status

**Implemented with live provider callbacks blocked by missing external credentials.**

The secure OAuth state, encrypted-token storage, Meta/LinkedIn authorization URL, callback, account listing, refresh, disconnect, ownership, migration, and UI implementations are complete. No Meta app, LinkedIn app, redirect, or token encryption key is configured in this workspace. No live provider callback or account identity has been verified.

## Acceptance status

| Acceptance item | Status |
|---|---|
| Meta/Facebook/Instagram authorization code flow | Implemented; live test blocked |
| LinkedIn member/organization authorization code flow | Implemented; live test blocked |
| Cryptographically random one-time OAuth state | Verified |
| AES-256-GCM token storage | Verified |
| Owner-scoped account APIs | Implemented and covered |
| Account disconnect/status/refresh | Implemented |
| Browser social account page | Implemented |
| Live eligible account identities | Blocked by provider credentials and approvals |
| Publishing | Not in Phase 07C |

## Meta Developer setup

1. Create or select a Meta for Developers app.
2. Add Facebook Login for Business or Facebook Login.
3. Add valid OAuth redirect URIs matching `META_REDIRECT_URI`.
4. Configure app mode and test users before using live user accounts.
5. Use a Meta app domain/review flow for production.
6. Request only approved permissions needed for the intended account.

For this implementation, the authorization request uses `email`, `public_profile`, `pages_show_list`, `pages_read_engagement`, `instagram_basic`, and `business_management`.

Instagram professional accounts are discovered through Facebook Pages that expose `instagram_business_account`. Personal Instagram accounts are not assumed eligible.

## LinkedIn Developer setup

1. Create or select a LinkedIn Developer App.
2. Configure the exact HTTPS redirect URI in `LINKEDIN_REDIRECT_URI`.
3. Add approved Sign In with LinkedIn using OpenID Connect permissions.
4. The implementation requests `openid`, `profile`, `email`, and `offline_access`.
5. Organization identity discovery requires additional approved organization/administrator permissions. It is not assumed available.
6. Use test accounts and complete LinkedIn API review before production use.

The live member identity is retrieved from `https://api.linkedin.com/v2/userinfo`. Organization ACL lookup is attempted only after member authorization; missing organization permissions do not invalidate a successful member connection.

## Environment

Configure these values only in ignored `.env.local`:

```dotenv
META_APP_ID=
META_APP_SECRET=
META_REDIRECT_URI=https://localhost/api/social/providers/meta/callback
META_API_VERSION=v27.0
LINKEDIN_CLIENT_ID=
LINKEDIN_CLIENT_SECRET=
LINKEDIN_REDIRECT_URI=https://localhost/api/social/providers/linkedin/callback
SOCIAL_TOKEN_ENCRYPTION_KEY=
```

`SOCIAL_TOKEN_ENCRYPTION_KEY` must be exactly 32 bytes, represented as 64 hexadecimal characters or 32-byte base64. `.env.example` contains placeholder names only. The local key must be stable across restarts or previously encrypted tokens cannot be decrypted.

## Database

Migration 702 adds:

- `social_oauth_states`
- `social_accounts`
- `social_account_tokens`
- `social_account_permissions`

Foreign keys cascade on account/user deletion. Each user/provider/account combination is unique. OAuth states expire after ten minutes and are consumed once. Provider tokens are encrypted with AES-256-GCM and never returned by account/status APIs.

Existing users, sessions, creations, media, posters, and AI usage remain preserved.

## API and UI

- `GET /api/social/accounts`
- `POST /api/social/providers/meta/connect`
- `GET /api/social/providers/meta/callback`
- `POST /api/social/providers/linkedin/connect`
- `GET /api/social/providers/linkedin/callback`
- `DELETE /api/social/accounts/[id]`
- `POST /api/social/accounts/[id]/refresh`
- `GET /api/social/accounts/[id]/status`

`/dashboard/social-accounts` provides provider connection actions, connected account cards, permission/status details, refresh, and disconnect controls.

## Security

- Server-side authorization code exchange.
- Cryptographically random state values.
- One-time state consumption.
- Exact configured callback URI validation.
- Same-origin checks for mutation endpoints.
- HttpOnly authenticated session enforcement.
- Owner-scoped database queries.
- AES-256-GCM token encryption at rest.
- No access/refresh token is serialized to browser APIs.
- Provider response bodies are not logged or returned.
- Callback redirects use generic safe status parameters.

## Testing

Automated Phase 07C coverage includes:

- Migration preservation and OAuth table creation.
- One-time state generation/consumption.
- Owner-scoped state records.
- AES-256-GCM encryption round trip.
- Missing provider configuration errors.
- Invalid redirect URI rejection.
- Official Meta and LinkedIn authorization endpoint URLs.
- State parameters on both provider flows.

`npm test` passed 35 tests in the full suite. `npm run typecheck` passed. `npm run lint` passed with two existing private-media `<img>` advisories. Live browser OAuth testing was not performed because provider credentials and approved test accounts are unavailable.

## Known limitations

- Meta Page and Instagram account discovery requires real Page and app permissions.
- LinkedIn organization discovery depends on approved organization permissions.
- Provider account expiration/revocation is surfaced in the UI and can be marked expired locally; a real provider revocation cannot be verified without credentials.
- Meta and LinkedIn live callback success remain external integration blockers.
- Refresh behavior is provider-dependent and a reconnect may be required if provider refresh tokens are unavailable.
- 07D publishing does not reuse or assume these connections yet.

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
