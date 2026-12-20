# BRIEFREADY

AI requirement analyzer that turns vague client project descriptions into a grounded, editable discovery brief — with no sign-in required.

## Features

- **Input & quick samples:** Paste any messy client brief or load 3 built-in examples.
- **Grounded requirement extraction:** Extracts requirements with `Confirmed`, `Unclear`, and `Missing` statuses and verifies every `sourcePhrase` verbatim against the original input.
- **Ambiguity detection:** Flags vague wording (with measurable clarifications) and high-impact unanswered decisions.
- **Editable workspace:** Edit the project brief, toggle/add/remove deliverables, and refine/prioritize `P0`–`P2` client questions inline.
- **One-click copy:** Copy any section or the full brief as formatted Markdown.
- **Honest Demo Mode:** Uses the free-tier **Google Gemini API** (`gemini-3.5-flash-lite` by default) when `GEMINI_API_KEY` is configured server-side. If the key is missing or quota is exhausted, it clearly labels **Demo Mode** output instead of pretending it is live AI.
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
3. *(Optional for live AI)* Create a free API key at [Google AI Studio](https://aistudio.google.com/apikey) and add it to `.env.local`:
   ```env
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   > Never commit `.env.local` or prefix the key with `NEXT_PUBLIC_`.
4. Start the dev server:
   ```bash
   pnpm dev
   ```

## Scripts

- `pnpm dev` — Run local development server
- `pnpm test` — Run Vitest test suite
- `pnpm typecheck` — Run TypeScript type check (`tsc --noEmit`)
- `pnpm build` — Build production bundle
- `pnpm start` — Start production server

## Free Public Deployment (Vercel Hobby)

1. Push this repository to GitHub (confirm `.env.local` is gitignored).
2. Import the repo in [Vercel](https://vercel.com/) using the **Hobby (Free)** tier.
3. Under **Project Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` = your Google AI Studio free-tier key
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite` (optional)
4. Keep **Deployment Protection** disabled so the public URL works without sign-in.
5. Deploy and verify `/api/health` returns `{ "ok": true, "geminiConfigured": true }`.
