# Phase 07A - OpenAI Content Generation

## Status

**Implemented and verified locally with a real authenticated OpenAI Responses API request.**

AI Studio returned three variations from `gpt-6-luna`; usage was persisted to the isolated SQLite test database. AI copy was edited, copied, saved to My Creations, and reopened for editing. Reel and post assistant integrations use the same authenticated server route.

## Acceptance criteria

- Uses `AI_PROVIDER`, `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL` on the server only.
- Accepts only the official HTTPS OpenAI Responses endpoint, without a custom port, URL credentials, query, or fragment.
- Requests strict JSON Schema output containing the requested number of content variations.
- Supports Instagram, Facebook, LinkedIn, general content, six tones, short/medium/long lengths, and 1/3/5 variations.
- Provides reel script ideas and post copy through the shared AI generation endpoint.
- Lets users edit, reset, copy, regenerate, and save generated copy.
- Stores drafts in SQLite and records successful/failed provider usage per signed-in user.
- Applies persistent user-level request limits and returns safe messages for quota, provider rate-limit, timeout, auth, refusal, incomplete, and malformed-response errors.

## Provider contract and configuration

The configured provider is `openai`, the endpoint is `https://api.openai.com/v1/responses`, and the verified model is `gpt-6-luna`.

The adapter sends a JSON `POST` with `model`, `instructions`, `input`, `reasoning.effort`, `max_output_tokens`, and `text.format` using a strict JSON Schema for `{ "variations": string[] }`. It reads `output_text` or `output[].content[]` and records `usage.input_tokens` and `usage.output_tokens`. Provider error bodies and credentials are not returned to clients.

Set the following in the ignored local `.env.local`:

```dotenv
AI_PROVIDER=openai
AI_API_URL=https://api.openai.com/v1/responses
AI_API_KEY=your-local-secret
AI_MODEL=gpt-6-luna
```

`.env.example` contains placeholders only. The local API key was checked without displaying it, was not committed, and was not copied into browser-visible variables.

## Implementation

- `src/lib/ai-provider.ts` - endpoint validation, request/response schema, timeout, provider errors.
- `src/app/api/ai/generate/route.ts` - authentication, same-origin check, input validation, rate limiting, and success/failure usage records.
- `src/app/api/ai/config/route.ts`, `src/app/api/ai/usage/route.ts` - safe configuration status and owner-scoped usage totals.
- `src/components/dashboard/ai-studio.tsx` - variations, editing, copy, save, and usage panel.
- `src/components/dashboard/draft-ai-generator.tsx`, `post-draft-form.tsx`, `reel-draft-form.tsx` - Post Assistant and Reel Ideas flows.
- `src/lib/security-attempts.ts`, `src/lib/database.ts` - persistent API limits and existing AI usage table.

## Test evidence

- Live AI Studio request: three Instagram variations; one successful `openai` / `gpt-6-luna` usage row, 176 input tokens and 200 output tokens.
- Live Post Assistant request: three Facebook variations; a selected 305-character caption saved with its uploaded media attached (title safely capped at 159 characters).
- Live Reel Ideas request: one 568-character script saved with media attached (title safely capped at 160 characters).
- Browser flow: generated copy edited, copied to clipboard, saved to SQLite, and reopened in an authenticated draft editor.
- AI usage was recorded per user; the Studio usage panel reflected one success and zero failures for the first isolated account at verification time.
- Provider mock tests cover request schema, usage parsing, exact variation count, quota, 401, 429, refusal, and invalid responses.
- Full suite: `npm test` - 30 passed, 0 failed.
- `npm run lint` passed with two `no-img-element` advisories in the private media preview component.
- `npm run typecheck` passed.
- `npm audit` and `npm audit --omit=dev` reported zero vulnerabilities.
- Production build passed from a same-drive verification mirror.

## Known limitations

- Provider-error behavior is covered with deterministic mock responses; a live failure was not induced against the real account.
- The real request used Instagram in AI Studio and Facebook in Post Assistant; LinkedIn is available in the UI/provider request contract but was not separately live-tested.
- No automatic retries are performed. Users can regenerate manually.
- OpenAI costs and account limits remain external provider concerns.
- A direct build from `E:\PostMitra` fails in this workspace because Next.js resolves the C: `node_modules` junction incorrectly. The production build passed from a same-drive mirror; see the root README.
- No OAuth, social publishing, scheduling automation, or AI image generation was added.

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
