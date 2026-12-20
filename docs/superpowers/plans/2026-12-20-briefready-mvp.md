# BRIEFREADY MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify BRIEFREADY, a polished, responsive, zero-auth Next.js hackathon MVP that analyzes vague client project descriptions using the free-tier Google Gemini API (with a clearly labeled Demo Mode fallback) and lets users edit and copy every section of the generated brief.

**Architecture:** Next.js App Router (TypeScript + Tailwind CSS) hosts a single-page discovery workspace paired with two lightweight route handlers (`/api/analyze` and `/api/health`). All LLM requests run server-side through `@google/genai` with Zod-validated JSON schemas and a verbatim source-phrase grounding verifier; missing keys or quota limits return unmistakable Demo Mode or structured error states without ever faking live AI output.

**Tech Stack:** Next.js 15/16 (App Router), React, TypeScript, Tailwind CSS v4, Zod v4, `@google/genai`, `lucide-react`, Vitest.

**Spec:** [2026-12-20-briefready-design.md](file:///C:/Users/syedk/Desktop/BriefReady/docs/superpowers/specs/2026-12-20-briefready-design.md)

## Global Constraints

- Use free-tier AI APIs and free-tier hosting only (Google Gemini free tier + Vercel Hobby tier).
- Default model: `gemini-3.5-flash-lite` (overridable via `GEMINI_MODEL` server env var).
- Never expose `GEMINI_API_KEY` in client bundles, `NEXT_PUBLIC_*` variables, logs, or Git.
- Never present fallback/demo output as live AI analysis; always surface `meta.mode` and a prominent notice.
- Public deployment must work without user sign-in.
- Verify every major feature with automated tests, type-check, production build, and live server probing before claiming it works.

## Review Focus

- **Empty, whitespace-only, or overly short input (<20 chars):** Must return a friendly validation message (`400`) without calling Gemini or crashing.
- **Fabricated / slightly paraphrased source phrases from Gemini:** Grounding verifier must check normalized substring matches and mark unverified quotes rather than displaying fake citations as confirmed quotes.
- **Missing `GEMINI_API_KEY` or `429` quota exhaustion:** Must never crash or masquerade as live AI; must show a clear Demo Mode notice or actionable quota message with a retry path.
- **Malformed JSON or schema-violating response from Gemini:** Must fail safely with a clean `502` error and preserve any existing draft in the UI.
- **Corrupted `localStorage` draft data on page load:** Must gracefully ignore bad JSON and boot cleanly without a blank screen.

---

### Task 1: Initialize Git & Scaffold Next.js App

**Files:**
- Create: `.gitignore`, `.env.example`, `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `src/app/globals.css`, `src/app/layout.tsx`

- [ ] **Step 1: Initialize Git repository** — `git init` and confirm clean repo.
- [ ] **Step 2: Create Next.js + TypeScript + Tailwind project structure** and install dependencies (`next`, `react`, `react-dom`, `zod`, `@google/genai`, `lucide-react`, and dev deps `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `vitest`).
- [ ] **Step 3: Configure `.gitignore`, `.env.example` (blank `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash-lite`), `tsconfig.json`, and `vitest.config.ts`.**
- [ ] **Step 4: Run baseline `npx vitest run` / `npm run build` check.**
- [ ] **Step 5: Commit scaffold.**

---

### Task 2: Analysis Schema, Grounding Verifier & Readiness Calculator

**Files:**
- Create: `src/lib/schema.ts`, `src/lib/grounding.ts`, `src/lib/markdown.ts`
- Test: `tests/lib.test.ts`

**Interfaces:**
- Produces: `AnalyzeRequestSchema`, `GeminiOutputSchema`, `AnalysisResultSchema`, types (`AnalysisResult`, `Requirement`, `VaguePhrase`, `UnansweredDecision`, `ProjectBrief`, `DeliverableItem`, `ClientQuestion`, `RequirementStatus`), `groundAnalysisRequirements(inputText, requirements)`, `computeReadinessStats(requirements)`, `formatAnalysisAsMarkdown(result)`, `formatQuestionsAsMarkdown(questions)`, `formatDeliverablesAsMarkdown(deliverables)`.

- [ ] **Step 1: Write unit tests in `tests/lib.test.ts`** covering:
  - Request validation rejecting empty/short (<20) and >12,000 char inputs.
  - Verbatim & case/whitespace-insensitive source-phrase grounding passing, and fabricated phrase marked `sourceVerified: false` with stripped count incremented.
  - Readiness stats calculation (counts + percentage handling empty list cleanly).
  - Markdown formatting for full brief, deliverables checklist, and prioritized questions.
- [ ] **Step 2: Implement `src/lib/schema.ts`, `src/lib/grounding.ts`, and `src/lib/markdown.ts`.**
- [ ] **Step 3: Run `npx vitest run tests/lib.test.ts` and verify all tests pass.**

---

### Task 3: Sample Briefs & Honest Deterministic Demo Analyzer

**Files:**
- Create: `src/lib/samples.ts`, `src/lib/demo-analyzer.ts`
- Test: `tests/demo-analyzer.test.ts`

**Interfaces:**
- Produces: `SAMPLE_BRIEFS` (3 realistic vague client descriptions), `buildDemoAnalysis(inputText: string, notice: string): AnalysisResult` (matches curated sample outputs when matching a sample, or runs honest keyword/sentence heuristic extraction on custom vague text — always setting `meta.mode = "demo"` and `meta.model = "deterministic-demo"`).

- [ ] **Step 1: Write tests in `tests/demo-analyzer.test.ts`** asserting:
  - Every sample brief produces valid `AnalysisResult` passing `AnalysisResultSchema.parse()`.
  - Every `sourcePhrase` marked `sourceVerified: true` exists verbatim in the sample text.
  - Custom vague text produces structured requirements, vague phrases, unanswered decisions, brief, deliverables, and `P0`–`P2` questions with `meta.mode === "demo"`.
- [ ] **Step 2: Implement `src/lib/samples.ts` and `src/lib/demo-analyzer.ts`.**
- [ ] **Step 3: Run `npx vitest run tests/demo-analyzer.test.ts` and verify PASS.**

---

### Task 4: Server-Side Gemini Client & API Routes (`/api/analyze`, `/api/health`)

**Files:**
- Create: `src/lib/gemini.ts`, `src/app/api/analyze/route.ts`, `src/app/api/health/route.ts`
- Test: `tests/analyze-route.test.ts`

**Interfaces:**
- Produces: `DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"`, `getConfiguredModel()`, `isGeminiConfigured()`, `analyzeWithGemini(inputText, deps?)`, `POST /api/analyze`, `GET /api/health`.

- [ ] **Step 1: Write tests in `tests/analyze-route.test.ts`** mocking Gemini client responses to verify:
  - `GET /api/health` returns `{ ok: true, geminiConfigured, model }` without exposing any key.
  - `POST /api/analyze` rejects short/invalid body with `400`.
  - Missing `GEMINI_API_KEY` returns `200` Demo Mode with clear `meta.notice` when `allowDemoFallback` is true (default), or `503` `MISSING_API_KEY` when false.
  - Valid Gemini JSON response passes Zod parsing, runs grounding check, and returns `meta.mode = "gemini"`.
  - Quota exhaustion (`429` / `RESOURCE_EXHAUSTED`) returns `429` `QUOTA_EXHAUSTED` with helpful message.
  - Malformed JSON / invalid schema from Gemini returns `502` without crashing or exposing secrets.
- [ ] **Step 2: Implement `src/lib/gemini.ts`, `src/app/api/analyze/route.ts`, and `src/app/api/health/route.ts`.**
- [ ] **Step 3: Run `npx vitest run tests/analyze-route.test.ts` and verify PASS.**

---

### Task 5: Editable, Copyable BriefReady Workspace UI

**Files:**
- Create: `src/lib/storage.ts`, `src/components/BriefReadyApp.tsx`, `src/components/BriefEditor.tsx`, `src/components/RequirementsPanel.tsx`, `src/components/AmbiguitiesPanel.tsx`, `src/components/DeliverablesPanel.tsx`, `src/components/QuestionsPanel.tsx`, `src/components/CopyButton.tsx`
- Modify: `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`

- [ ] **Step 1: Implement safe `localStorage` draft persistence (`src/lib/storage.ts`)** with JSON/Zod validation so corrupted data resets cleanly.
- [ ] **Step 2: Build clean, cohesive, responsive UI components** with crisp editorial styling (neutral slate/paper palette, emerald/amber/rose semantic status pills, subtle motion, mobile-friendly tabs, accessible labels):
  - Input card with sample pills, character count, privacy hint, and `Analyze Brief` CTA.
  - Explicit Mode banner when running in Demo Mode or recovering from quota/API errors.
  - Readiness meter showing `Confirmed` / `Unclear` / `Missing` counts.
  - Tabbed editor for Brief, Requirements (status filter + source quotes), Vague Wording & Decisions, Deliverables Checklist (toggle/add/edit/delete), and Client Questions (`P0`/`P1`/`P2` filter + add/edit/delete).
  - One-click copy buttons for each section and full Markdown brief.
- [ ] **Step 3: Wire into `src/app/page.tsx` and confirm no `GEMINI_API_KEY` or server-only import leaks into client code.**

---

### Task 6: Verification, Build & Deployment Readiness

**Files:**
- Create: `README.md` (setup, free-tier Gemini env setup, Vercel no-auth deploy steps)

- [ ] **Step 1: Run full test suite (`npx vitest run`).**
- [ ] **Step 2: Run TypeScript check (`npx tsc --noEmit`) and production build (`npm run build`).**
- [ ] **Step 3: Start production server briefly inside one command and probe `/`, `/api/health`, valid `POST /api/analyze`, invalid short `POST /api/analyze`, and ensure API key is absent from built client chunks.**
- [ ] **Step 4: Commit clean MVP to Git.**
- [ ] **Step 5: Report exact verified results and concise instructions to add free `GEMINI_API_KEY` and deploy publicly on Vercel free tier.**
