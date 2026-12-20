# BRIEFREADY MVP Design Specification

**Date:** 2026-12-20
**Status:** Approved for implementation (fresh project in empty repository)
**Target:** Round 2 Hackathon MVP — public, no-auth web app using free-tier services only

## 1. Intent & Why

Agencies, freelancers, and product teams routinely receive messy, vague client messages ("build us something like Airbnb but simpler, fast, mobile-friendly, maybe AI later"). Turning those into clear scope, spotting hidden gaps, and writing sharp discovery questions takes time and causes expensive rework when missed.

**BRIEFREADY** is an AI requirement analyzer that converts raw, vague client descriptions into a structured, grounded, editable discovery workspace: extracted requirements with exact source phrases, explicit status classifications (`Confirmed`, `Unclear`, `Missing`), vague wording flags, unanswered decisions, an editable project brief, a deliverables checklist, and prioritized client questions — all copyable in one click with zero login friction.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Accept raw, vague client project descriptions (paste or pick a built-in sample).
- Extract requirements paired with supporting **verbatim source phrases** from the input text.
- Classify each requirement as `Confirmed`, `Unclear`, or `Missing`.
- Identify vague wording (with suggested clarification) and unanswered decisions (with impact level).
- Generate a structured, **editable** project brief.
- Generate an **editable** deliverables checklist (checkable, add/remove/edit items).
- Generate **editable**, prioritized client questions (`P0` / `P1` / `P2`).
- Let users copy individual sections or the entire workspace as formatted Markdown.
- Persist the current working draft in browser `localStorage` so refreshes never lose edits.
- Keep the public app usable without sign-in or accounts.
- Use **only free-tier AI and hosting**: Google Gemini API free tier (`GEMINI_API_KEY` server-side only) + Vercel Hobby tier.

### Non-Goals
- User authentication, accounts, teams, or multi-user collaboration.
- Database persistence or server-side saved project history.
- Paid APIs, billing-required services, file upload OCR, PDF export engines, or email sending.
- Pretending fallback/demo output is live AI analysis.

### Anti-Goals (Failure Modes)
- Exposing `GEMINI_API_KEY` in client bundles, `NEXT_PUBLIC_*` variables, or Git history.
- Returning hallucinated `sourcePhrase` values without verifying they exist in the client input.
- Silently falling back to mock data while displaying it as "AI-generated."
- Blocking visitors with a login screen or crashing with an opaque error when quota is exhausted or the key is unset.

## 3. Constraints & Verified Free-Tier Decisions

- **Framework:** Next.js (App Router, TypeScript), Tailwind CSS, Zod, `@google/genai` (official Google GenAI SDK), `lucide-react`.
- **Testing:** Vitest (unit/API/logic tests) + TypeScript type-check (`tsc --noEmit`) + production build (`next build`) + live HTTP/server verification.
- **Gemini Free Tier (verified 2026-12-20):**
  - Default model: `gemini-3.5-flash-lite` (active fast free-tier replacement after `gemini-2.5-flash` deprecated on Dec 1, 2026). Configurable via server-side `GEMINI_MODEL` environment variable so it can be swapped without code changes.
  - Note: Gemini Free Tier prompts/outputs may be used by Google to improve products — include a subtle user-facing privacy note ("Avoid pasting confidential secrets").
  - Rate limits are enforced per project across RPM/TPM/RPD and return `429` / quota errors when exceeded.
- **Secrets:** Stored strictly in `.env.local` (gitignored) and Vercel Environment Variables (`GEMINI_API_KEY`, optional `GEMINI_MODEL`). Commit only `.env.example` with blank values.
- **Hosting:** Vercel Hobby (free tier, no credit card, non-commercial/hackathon use; 100 GB bandwidth/mo, 1M function invocations/mo; hard pause instead of billing overages). Keep pages static where possible and avoid heavy assets.

## 4. Approaches Considered

| Approach | Summary | Decision |
|---|---|---|
| **A. Next.js Full-Stack + Server Gemini API** | Next.js App Router, Tailwind, Zod, `/api/analyze` calling `@google/genai` with `responseJsonSchema`, plus explicit Demo Mode when unconfigured/quota-hit. | **Selected** — keeps API keys server-side, single-repo deployment to Vercel free tier, strong typing, fast iteration. |
| B. Vite SPA + Separate Serverless Function | Client React SPA with standalone `/api/analyze.ts`. | Rejected — extra local dev wiring and routing glue compared to Next.js App Router. |
| C. Pure Client-Side Rule Engine | Static SPA with heuristics only, no backend. | Rejected — weak extraction quality on messy client prompts compared to structured Gemini output. |

## 5. Architecture & Data Contract

### Analysis Modes (Strict Honesty Contract)
Every analysis response includes `meta`:
- `mode: "gemini" | "demo"`
- `model: string` (e.g., `"gemini-3.5-flash-lite"` or `"deterministic-demo"`)
- `notice?: string` (shown prominently in a banner when `mode === "demo"`, e.g., API key missing or free-tier quota exhausted)
- `analyzedAt: string` (ISO timestamp)
- `groundingStats: { totalWithSource: number; verified: number; stripped: number }`

If `GEMINI_API_KEY` is missing:
- Default behavior: user sees an unmistakable **Demo Mode** banner explaining the key is not configured and can still inspect/edit/copy a realistic deterministic analysis tailored to sample briefs (or heuristically extracted from custom text). The API also supports `mode: "live-only"` if the UI lets users retry live AI explicitly.
If `GEMINI_API_KEY` is set and Gemini returns `429` / quota exhausted:
- Return clear `rate_limited` status with a friendly explanation and an option to view a clearly badged **Demo Mode** preview instead — never disguise fallback output as Gemini output.

### Core Zod Schema (`src/lib/schema.ts`)
- `Requirement`: `{ id, title, description, status: "Confirmed" | "Unclear" | "Missing", category, sourcePhrase: string | null, sourceVerified: boolean, rationale }`
- `VaguePhrase`: `{ id, phrase, issue, suggestedClarification }`
- `UnansweredDecision`: `{ id, topic, whyItMatters, impact: "High" | "Medium" | "Low" }`
- `ProjectBrief`: `{ title, summary, goals: string[], targetUsers: string[], scopeIn: string[], scopeOut: string[], constraints: string[], timelineAndBudget: string }`
- `DeliverableItem`: `{ id, item, description, done: boolean, linkedRequirementIds: string[] }`
- `ClientQuestion`: `{ id, question, priority: "P0" | "P1" | "P2", reason, linkedItem: string }`
- `AnalysisResult`: `{ meta, inputText, requirements, vaguePhrases, unansweredDecisions, projectBrief, deliverables, clientQuestions }`

### Source Phrase Grounding (`src/lib/grounding.ts`)
After Gemini (or demo mode) returns JSON:
- Normalize whitespace and quote punctuation on both `sourcePhrase` and `inputText`.
- Check case-insensitive substring match against `inputText`.
- Mark `sourceVerified: true` when found verbatim (ignoring case/extra whitespace).
- If a claimed `sourcePhrase` is **not** found in the input, set `sourceVerified: false` (and strip unverifiable quote display in UI with a subtle badge), tracking counts in `meta.groundingStats`. This prevents fabricated citations.

### API Route (`src/app/api/analyze/route.ts`)
- `POST /api/analyze` accepts `{ inputText: string, allowDemoFallback?: boolean }`.
- Validates input length (min 20 chars, max 12,000 chars) with Zod; returns `400` on invalid payloads.
- If `GEMINI_API_KEY` is absent:
  - If `allowDemoFallback !== false`, returns `200` with `meta.mode = "demo"` and clear `meta.notice`.
  - Otherwise returns `503` with `{ code: "MISSING_API_KEY", message }`.
- Calls `@google/genai` `ai.models.generateContent` with `responseMimeType: "application/json"`, `responseJsonSchema`, temperature `0.2`, timeout guard, and parses with Zod.
- On `429` / `RESOURCE_EXHAUSTED`: returns `429` with `{ code: "QUOTA_EXHAUSTED", message }` (or demo payload if `allowDemoFallback` explicitly requested).
- On upstream/parse failures: returns clean `502` JSON with actionable error message, never leaking stack traces or keys.
- `GET /api/health` returns `{ ok: true, geminiConfigured: boolean, model: string }` (never exposing key characters).

## 6. UI / UX Design

Clean, editorial, high-trust workspace aesthetic:
- **Top bar:** BRIEFREADY brand mark, live status pill (`Live Gemini AI` vs. `Demo Mode — No API Key`), privacy hint, `Reset Draft`, `Copy Full Brief`.
- **Two-column desktop layout (stacked cleanly on mobile):**
  - **Left column (Input & Readiness Snapshot):**
    - Textarea for raw client message with character count & `Analyze Brief` CTA.
    - 3 one-click sample chips (SaaS Booking App, Local Bakery E-Commerce, Internal Ops Dashboard) so judges can test immediately.
    - Compact **Brief Readiness Score & Breakdown** (Confirmed / Unclear / Missing counts + percentage meter) once analyzed.
    - Clear inline warning banner whenever viewing Demo Mode or hitting an error/quota limit, with a retry button.
  - **Right column (Editable Workspace with Tabs):**
    - **Overview & Brief:** Editable title, summary, goals, target users, in-scope, out-of-scope, constraints, timeline & budget (add/edit/remove bullets inline).
    - **Requirements:** Filter pills (`All`, `Confirmed`, `Unclear`, `Missing`), status badge, category tag, rationale, and highlighted verbatim source phrase (plus `Unverified quote` badge if grounding check failed).
    - **Vague & Decisions:** Side-by-side/stacked cards for vague phrases (original quote + why it's vague + suggested rewrite) and unanswered decisions (impact badge `High` / `Medium` / `Low`).
    - **Deliverables:** Interactive checklist (checkbox toggle, inline text edit, add new item, delete item, progress counter).
    - **Questions:** Prioritized `P0` / `P1` / `P2` discovery questions (edit text, change priority, add/delete, copy questions-only as client-ready email/Slack list).
- **One-click Copy:** Every tab has a section copy button plus a global `Copy Full Markdown` button with crisp copied confirmation.
- **Persistence:** Auto-saves current `AnalysisResult` and input text in `localStorage` under a versioned key (`briefready:draft:v1`).

## 7. Security & Builder Decisions (Left to Implementation)
- Never log `GEMINI_API_KEY` or full user secrets.
- Add `.gitignore` covering `.env*` (except `.env.example`), `node_modules`, `.next`.
- Use simple in-memory per-IP lightweight rate limiting guard in `/api/analyze` (optional safeguard for bursts; note Vercel serverless instances don't share memory across cold starts, which is acceptable for a hackathon MVP).
- Avoid external paid fonts/assets; use `next/font/google` (`Inter` and `JetBrains Mono`) or clean system fallbacks.
- Keep component tree focused and readable: `src/lib/*` for pure logic, `src/components/*` for UI pieces.
