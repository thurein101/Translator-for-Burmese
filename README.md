# Myanmar-First Multilingual Translation Platform

Separate production-oriented Next.js 16 App Router application (not a copy or modification of `fashion-shop`). Burmese is the default interface language.

## Stack

- Next.js 16.3.7 App Router, React 19, strict TypeScript, Tailwind CSS v4, shadcn/ui + Radix, Lucide, next-themes
- PostgreSQL + Prisma 7 (`prisma-client` generator + `pg` driver adapter)
- Better Auth (email + password, optional Google OAuth; no OTP or email verification)
- SWR for client data, React Hook Form + Zod 4 for forms and server validation
- Cache Components enabled; only public language metadata is placed in the shared cache

## Languages

`my` (Burmese), `en`, `th`, `vi`, `ko`, `ja`. The single registry is `lib/translation/language-registry.ts`; adding a language requires verified provider support plus one registry entry.

## Architecture (serial folder layout)

```text
app/
  (app)/                 # translate, history, favorites, settings
  (auth)/                # login, register, forgot-password, verify-email
  actions/               # server actions (guest history import)
  api/
    auth/[...all]/       # Better Auth handler
    translate/           # POST translate (guest + registered)
    speech/recognize/    # POST verified Google Cloud STT fallback
    languages/           # GET public cached language metadata
    history/             # GET/DELETE registered user history
    favorites/           # GET/POST/DELETE registered user favorites
    preferences/         # GET/PUT registered user preferences
components/
  auth/                  # auth forms and links
  favorites/             # favorites view
  history/               # history view
  layout/                # static shell + session-aware header
  providers/             # theme + locale + motion providers
  settings/              # settings view + theme toggle
  shared/                # API client, language select, cards, copy/speak, guest import
  translate/             # translation workspace + hybrid voice input
  ui/                    # shadcn/ui primitives
lib/
  api/                   # localStorage guest history
  auth*.ts, session.ts   # auth setup and server session helpers
  cache_tag.ts           # public cache tags only
  data/                  # database access (translations, favorites, preferences, usage, languages)
  error_code.ts          # Burmese-safe error codes
  env.ts                 # server env helpers
  generated/prisma/      # generated Prisma 7 client (gitignored)
  i18n/                  # Burmese/English UI dictionaries
  prisma.ts              # pooled Prisma client
  security/              # rate limiting, request limits, ownership, API responses
  translation/           # registry, provider adapter, service, error normalization
  validation/            # Zod schemas
  voice/                 # browser STT/TTS + Google Cloud STT v2 adapter
prisma/schema.prisma     # Better Auth + domain + usage log + rate limit bucket
tests/                   # node:test suites run with tsx
```

## Translation provider

`MyMemoryTranslationProvider` (`lib/translation/mymemory-translation.provider.ts`) calls the free MyMemory API via native `fetch` (`https://api.mymemory.translated.net/get`). No Google Cloud Translation API, no billing, and no Google translation credentials are used.

- Request: `q` + `langpair=source|target` (URL-encoded with `URLSearchParams`).
- Optional `MYMEMORY_EMAIL` is sent as `de` for the higher free quota tier.
- Response handling validates `responseStatus`, `responseDetails`, `quotaFinished`, and `responseData.translatedText`.
- HTML entities are decoded and suspicious echo/empty/error payloads are rejected (no silent source-text fallback).
- Auto-detect is handled by a local script heuristic for the 6 supported languages (MyMemory has no reliable detect endpoint); the detected language is still returned in the API response.
- Input is capped at 1000 characters.

## Hybrid voice

- Browser `SpeechRecognition` first (`my-MM`, `en-US`, `th-TH`, `vi-VN`, `ko-KR`, `ja-JP`), 30s cap, no audio upload.
- On browser failure (excluding mic permission denial), a short `MediaRecorder` clip is sent to `/api/speech/recognize`, which calls verified Google Cloud Speech-to-Text v2 `chirp_2` in `asia-southeast1`. Raw audio is never stored.
- Speech output uses browser `SpeechSynthesis` only after a real voice for the target language is found.

## Guest vs registered

- Guests translate immediately and store up to 50 capped records in `localStorage` on this device only.
- Registered users get database history, favorites, preferences, and server-enforced ownership (`lib/security/ownership.ts`). On login, a banner offers Zod-validated import of guest history via `app/actions/guest-import.ts`.
- Private data is never placed in the shared cache; private API responses set `Cache-Control: private, no-store`.

## Security

- Server-side Zod validation on every request, origin/CSRF checks on cookie-authenticated mutations, body-size caps, timeouts.
- PostgreSQL-backed fixed-window rate limiting (`RateLimitBucket`) shared across instances; guest quotas are lower than user quotas.
- Analytics (`UsageLog`) stores metadata only, never source/translated text, raw IP, audio, or credentials. Errors are normalized to Burmese/English UI messages on the client; technical details are logged server-side only.

## Setup

1. Copy `.env.example` to `.env.local` and fill in values locally. Never paste secrets into chat.
2. `npm install`
3. `npx prisma generate`
4. Database migration requires explicit approval before running; review `prisma/schema.prisma` and the generated migration SQL first.
5. `npm run dev`

MyMemory: no API key required. Optionally set `MYMEMORY_EMAIL` for a higher free daily quota.

Google Cloud (speech fallback only): use `gcloud auth application-default login` locally or set `GOOGLE_APPLICATION_CREDENTIALS` to an absolute path outside the repo. Never use `NEXT_PUBLIC_*` for secrets.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
# Translator-for-Burmese-V1
