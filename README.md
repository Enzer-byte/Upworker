# Upworker

Open-source, standalone AI Proposal Studio, 60-Second Loom Script Generator, Connects ROI Tracker, and Client Reply Assistant built with Next.js App Router, `@google/genai`, Supabase, and an Obsidian Command Center UI + installable Android PWA.

> **Customize for your own profile:** Copy `research/knowledge-base.json` to `research/knowledge-base.local.json` (gitignored) and replace it with your own verified case studies, certifications, and client reviews.

## Architecture

```text
Job Post + Screening Questions
  │
  ▼
Step 1: Job Analyzer & Trap Detector (@google/genai)
  ├── Fit Score (0–100) + Connects Verdict (bid | cautious | skip)
  ├── Secret Keyword Extractor (Line-1 canary check)
  ├── Loom Request Detector (triggers 60s 4-beat Loom Script)
  └── Prompt-Injection & Red-Flag Scanner
  │
  ▼
Step 2: Proof-Point Matcher (research/knowledge-base.json)
  └── Locks your verified metrics & brand experience verbatim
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
        └── Auto-repair pass on fail -> Mobile Thumb-Zone UI, Reply Assistant & ROI Tracker
```

## Features

- **Proposal Studio:** Paste any job post -> detect hidden keyword traps & prompt injections -> generate 3 humanized angles + screening answers + a 4-beat **60s Loom Script** -> live **Sentence Rhythm Bar Chart** & 160-char Upwork mobile feed preview.
- **Client Reply Assistant:** Paste any client DM or technical interview question -> draft a fact-locked, humanized reply (`Technical Deep-Dive`, `Concise Executive`, `Audit Follow-Up`).
- **Connects ROI & Angle Tracker:** Log Connects spent and Boosted vs. Organic status to measure Reply/Interview rates by proposal angle.
- **Model Picker:** Switch Gemini models live from the top bar (`Gemini 4 Hydrogen`, `Gemini 4 Carbon`, `Gemini 3 Flash`, `Gemini Flash Latest`, `Gemini 2.5 Pro`).
- **Installable Android PWA:** Standalone mobile experience with sticky thumb-zone refinements (`Shorter`, `Technical`, `Stronger Hook`, `Copy`, `Mark Sent`).
- **Zero-Config Demo Mode:** Runs out of the box without API keys using deterministic local generation + `localStorage`.

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables (optional — omit to run in Demo Mode):

```bash
cp .env.local.example .env.local
```

Populate `.env.local` with:
- `GEMINI_API_KEY`
- `GEMINI_PRO_MODEL` / `GEMINI_FLASH_MODEL` (optional overrides)
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` (optional cloud sync)
- `ALLOWED_USER_EMAIL` (optional single-user auth lock)

3. Apply `supabase/schema.sql` in your Supabase SQL editor if using cloud sync.

4. Start the app:

```bash
npm run dev
```

## Scripts

```bash
npm test        # Run Vitest unit suite (anti-slop linter + pipeline)
npm run typecheck
npm run build
npm run start
```
