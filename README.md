# Upworker

Personal Upwork Proposal Platform and installable Android PWA built for **Ebenezer O.** (Top Rated, 100% JSS Klaviyo & DTC eCommerce Email/SMS Marketing specialist).

## Architecture

```text
Job Post + Screening Questions
  │
  ▼
Step 1: Job Analyzer & Trap Detector (gemini-3-pro-preview, HIGH)
  ├── Fit Score (0–100) + Connects Verdict (bid | cautious | skip)
  ├── Secret Keyword Extractor (Line-1 canary check)
  └── Prompt-Injection & Red-Flag Scanner
  │
  ▼
Step 2: Proof-Point Matcher (research/knowledge-base.json)
  └── Locks verified metrics & brand experience verbatim
  │
  ▼
Step 3: Two-Pass Humanized Generator (3 Angles + Screening Answers)
  ├── Diagnosis-First
  ├── Proof-Led
  └── Audit / Loom Hook
  │
  ▼
Step 4: Deterministic 4-Gate Linter (src/lib/linter/anti-slop.ts)
  ├── fact_check         (100% locked facts preserved)
  ├── banned_scan        (0 AI-isms, no "I" opener, no template scaffolding)
  ├── readability_rhythm (8–25 word spread, rhythm score > 4.0)
  └── secret_keyword     (placed on Line 1 if detected)
        │
        └── Auto-repair pass on fail -> Mobile Thumb-Zone UI & Outcome Tracker
```

## Stack

- **Framework:** Next.js App Router + TypeScript + Tailwind CSS v4
- **AI Pipeline:** `@google/genai` (`gemini-3-pro-preview` + `gemini-3-flash-preview` for one-tap refinements)
- **Database & Auth:** Supabase Postgres (RLS) + `@supabase/ssr` single-user email guard (`ALLOWED_USER_EMAIL`), with automatic local demo fallback when env vars are unset
- **PWA:** `public/manifest.webmanifest` + `public/sw.js` (Android home-screen installable)

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables:

```bash
cp .env.local.example .env.local
```

Populate `.env.local` with:
- `GEMINI_API_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `ALLOWED_USER_EMAIL`

3. Apply the Postgres schema in your Supabase SQL editor:
   - Run `supabase/schema.sql`

4. Start the app:

```bash
npm run dev
```

Open `http://localhost:3000`. Without `.env.local` keys, the app runs in **Demo Mode** with deterministic job/trap parsing, proof matching, and `localStorage` persistence.

## Android PWA Install

1. Deploy to HTTPS (e.g. Vercel) with `.env.local` variables configured.
2. Open the deployed URL in Chrome on Android.
3. Tap **Install app** / **Add to Home screen** for standalone mobile access with the sticky thumb-zone refinement bar (`Shorter`, `Technical`, `Stronger Hook`, `Copy`, `Mark Sent`).

## Scripts

```bash
npm test        # Run Vitest unit suite (anti-slop linter + pipeline)
npm run typecheck
npm run build
npm run start
```

## Project Layout

```text
├── research/
│   ├── knowledge-base.json      # Verified profile stats, certs, case studies, reviews
│   └── winning-patterns.md      # 2025/2026 Upwork rules + humanized writing spec
├── supabase/schema.sql          # RLS Postgres tables (knowledge_items, proposals, proposal_revisions)
├── public/                      # Android PWA manifest, service worker, icons
└── src/
    ├── app/api/                 # REST endpoints (generate, refine, outcome, proposals, knowledge)
    ├── components/              # GenerateView, TrackerView, ProofVaultView, ProposalWorkspace
    ├── lib/ai/pipeline.ts       # Multi-step @google/genai pipeline + demo fallback
    ├── lib/linter/anti-slop.ts  # Deterministic 4-gate humanized linter
    └── lib/supabase/            # SSR clients + store + demo fallback
```
