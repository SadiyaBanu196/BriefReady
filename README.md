# BRIEFREADY

AI requirement analyzer that turns vague client project descriptions into a grounded, editable discovery brief — with no sign-in required.

## Features

- **Input & quick samples:** Paste any messy client brief or load 3 built-in examples.
- **Grounded requirement extraction:** Extracts requirements with `Confirmed`, `Unclear`, and `Missing` statuses and verifies every `sourcePhrase` verbatim against the original input.
- **Ambiguity detection:** Flags vague wording (with measurable clarifications) and high-impact unanswered decisions.
- **Editable workspace:** Edit the project brief, toggle/add/remove deliverables, and refine/prioritize `P0`–`P2` client questions inline.
- **One-click copy & export:** Copy any section or the full brief as formatted Markdown, or download the current edited brief as a `.md` file.
- **Cross-provider fallback & Demo Mode:** Uses the free-tier **Google Gemini API** (`gemini-3.5-flash-lite` with automatic `503` fallback to `gemini-3.5-flash`) or any **OpenAI-compatible** free-tier API (`AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL`) configured server-side. If both providers are configured and the primary returns `429` or `503`, BRIEFREADY automatically falls back to the backup provider once before surfacing an error or Demo Mode.
- **Per-IP rate limiting:** `/api/analyze` enforces a configurable sliding-window rate limit (`RATE_LIMIT_MAX_REQUESTS`, `RATE_LIMIT_WINDOW_SECONDS`) and returns a clean `429` with `Retry-After`.
- **Zero sign-in:** Drafts persist locally in your browser (`localStorage`).

## Local Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. *(Optional for live AI)* Configure **one** server-side provider in `.env.local`:
   - **Option A — Google Gemini (default):** Create a free API key at [Google AI Studio](https://aistudio.google.com/apikey):
     ```env
     GEMINI_API_KEY=your_key_here
     GEMINI_MODEL=gemini-3.5-flash-lite
     ```
   - **Option B — OpenAI-compatible free-tier provider** (e.g. Groq, Cerebras, OpenRouter `:free`):
     ```env
     AI_PROVIDER=openai-compatible
     AI_BASE_URL=https://api.groq.com/openai/v1
     AI_API_KEY=your_provider_key_here
     AI_MODEL=llama-3.3-70b-versatile
     ```
   > Never commit `.env.local` or prefix any API key with `NEXT_PUBLIC_`. Note that free-tier providers are intended for prototyping/low-volume use and enforce strict rate limits.
4. Start the dev server:
   ```bash
   pnpm dev
   ```

## Scripts & Local Testing

- `pnpm dev` — Run local development server
- `pnpm test` — Run Vitest test suite (`30` unit & API route tests)
- `pnpm typecheck` — Run TypeScript type check (`tsc --noEmit`)
- `pnpm build` — Build production bundle
- `pnpm start` — Start production server

To verify locally after starting `pnpm dev` (or `pnpm build && pnpm start`):
1. Open `http://localhost:3000/api/health` and confirm `ok: true` and your active `provider` / `model`.
2. Paste a brief or click one of the 3 sample chips and click **Analyze Brief**.

## Demo Mode & Source Grounding

- If no server-side AI credentials are configured, `/api/analyze` automatically returns a clearly badged **Demo Mode** analysis (curated for the 3 samples or deterministic heuristics for custom text).
- If a live provider hits a `429` rate limit, `503` high-demand outage, or upstream error, the UI surfaces the exact error and offers a **Preview Demo Mode** fallback without ever disguising demo output as live AI.
- Every `sourcePhrase` returned by an AI provider is checked verbatim (case- and whitespace-normalized) against the client input; unverifiable quotes are flagged as unverified.

## Free Public Deployment (Vercel Hobby)

1. Push this repository to GitHub (confirm `.env.local` is gitignored).
2. Import the repo in [Vercel](https://vercel.com/) using the **Hobby (Free)** tier.
3. Under **Project Settings → Environment Variables**, add **either**:
   - **Gemini (default):** `GEMINI_API_KEY`, optional `GEMINI_MODEL` (`gemini-3.5-flash-lite`), optional `GEMINI_FALLBACK_MODEL` (`gemini-3.5-flash`)
   - **OpenAI-compatible:** `AI_PROVIDER=openai-compatible`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`
4. Keep **Deployment Protection** disabled so the public URL works without sign-in.
5. Deploy and verify `/api/health` returns `{ "ok": true, "geminiConfigured": true, "provider": "...", "model": "..." }`.

## Limitations & Privacy

- **Browser-only persistence:** Drafts are saved in `localStorage` on the current device/browser (no accounts, teams, or server-side database).
- **Free-tier AI limits:** Free-tier providers enforce strict per-minute and daily quotas and may log prompts/responses for safety or product improvement. Avoid pasting confidential secrets, credentials, or sensitive PII.
- **Per-instance rate limiting on serverless:** `/api/analyze` uses a lightweight in-memory sliding-window rate limiter (`src/lib/rate-limit.ts`). On Vercel serverless functions, memory is not shared across separate instances or cold starts; for strict global rate limiting across all instances, use a shared store such as Upstash Redis.
- **Scope:** Text-only input in MVP (no file/PDF upload, OCR, or direct email sending).
