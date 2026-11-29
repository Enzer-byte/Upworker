---
name: humanized-writing
description: Two-pass writing system that diagnoses AI tells, reconstructs drafts with natural rhythm and concrete verbs, and validates output against strict factual, stylistic, and readability gates.
---

# Humanized Writing Skill

This skill acts as a traffic router. Instead of relying on vague prompt instructions like *"write like a human,"* it routes raw drafts through a structured four-step pipeline backed by reference files and automated validation gates.

**Pipeline:** `01 Read Input` -> `02 Pick Preset` -> `03 Run 2 Passes` -> `04 Validate (Loop on Fail)`

---

## Reference Materials

Read these files from `references/` before running Pass 1 and Pass 2:

| File | Purpose |
| :--- | :--- |
| `references/rubric.md` | 8 scoring criteria defining "human enough" (requires Natural Rhythm score `> 4.0`). |
| `references/taboo-phrases.md` | Categorized AI-isms, buzzwords, structural tells, and the 17 banned phrase patterns. |
| `references/edit-library.md` | Before/after examples demonstrating each transformation type. |
| `references/fact-preservation.md` | Rules for locking numbers, names, dates, quotes, and qualifiers verbatim. |

---

## Step 1: Read Input & Pick a Preset

Analyze the incoming draft and user instructions to select one of the four presets below. If the user does not specify one, infer the best fit from the draft's format and audience.

1. **Conversational / Social**
   * **Use for:** LinkedIn posts, X threads, newsletters, personal updates.
   * **Voice:** Direct, punchy, light contractions, strong opening hook, short paragraphs.
2. **Editorial / Essay**
   * **Use for:** Blog posts, opinion pieces, long-form articles, thought leadership.
   * **Voice:** Reflective, narrative momentum, varied paragraph pacing, sharp transitions without signpost clichés.
3. **Email / Marketing**
   * **Use for:** Outreach emails, landing pages, launch announcements, product copy.
   * **Voice:** Reader-focused, benefit-driven, zero fluff, clear call to action.
4. **Professional / Technical**
   * **Use for:** Reports, memos, documentation, executive summaries, case studies.
   * **Voice:** Crisp, objective, precise terminology, active voice, zero corporate jargon.

---

## Step 2: Pass 1 — Diagnosis (Audit Only)

**Do not rewrite a single word during Pass 1.** Read `references/taboo-phrases.md` and `references/fact-preservation.md`, then produce an internal diagnosis covering four checks:

1. **Scan Banned Phrases:** Flag every instance of the 17 banned phrase patterns, overused buzzwords (e.g., *leverage, robust, delve, tapestry, testament*), and stiff AI transitions.
2. **Flag Flat Rhythm:** Measure sentence lengths across the draft. Highlight runs of monotonous, uniform-length sentences (e.g., multiple 14–18 word sentences in a row).
3. **Lock Untouchable Facts:** Extract and lock every number, percentage, currency figure, proper name, date, technical spec, and qualifier that must remain verbatim.
4. **Identify Audience & Intent:** State who is reading this, what they already know, and what the draft is trying to make them think or do.

---

## Step 3: Pass 2 — Reconstruction

Read `references/rubric.md` and `references/edit-library.md`. Rewrite the draft using **every note from Pass 1** and the chosen preset:

* **Preserve Locked Facts Verbatim:** Every locked number, name, date, and qualifier must appear accurately with zero distortion.
* **Vary Sentence Rhythm Naturally:** Break monotone cadence by varying sentence lengths organically across **8–25 words**, mixing crisp short punches with longer, flowing thoughts.
* **Swap Abstract Verbs for Concrete Actions:** Replace weak nominalizations and filler verbs (*utilize, facilitate, implement, drive*) with specific, physical, or observable actions.
* **Cut Template Structures:** Strip out rigid AI scaffolding (e.g., *"It's not just X, it's Y"*, forced rule-of-three lists, robotic summary conclusions).
* **Apply the Edit Library:** Match transformations to the before/after patterns in `references/edit-library.md`.

---

## Step 4: Validation Gates (`scripts/`)

Before shipping the output, run all four automated checks in `scripts/` against the original draft, the locked facts list, and the Pass 2 rewrite:

| Script | Check | Passing Threshold |
| :--- | :--- | :--- |
| `scripts/fact_check.py` | Verifies every locked fact (numbers, names, dates) stayed intact. | `100%` locked facts preserved |
| `scripts/banned_scan.py` | Scans output for surviving taboo words and banned phrase patterns. | `0 / 17` banned patterns detected |
| `scripts/readability.py` | Measures sentence length distribution, variance, and natural rhythm. | Variance `8–25` words; Rhythm score `> 4.0` |
| `scripts/drift_check.py` | Compares semantic similarity and length ratio to flag over-editing. | Within preset drift tolerance |

### Gate Routing Rule

* **FAIL:** If *any* of the 4 checks fail, feed the exact failure report back into **Pass 2 (Reconstruction)** and revise only what is needed to pass without breaking previously passing gates.
* **PASS:** Once all 4 checks pass and the draft clears all 8 criteria in `references/rubric.md`, deliver the finalized humanized output to the user.

---

## Maintaining the Skill (Living System)

This skill is designed to evolve. Whenever a new AI tell, repetitive cadence, or phrasing pattern slips through:

1. Add the new pattern to `references/taboo-phrases.md` (and update `scripts/banned_scan.py`).
2. Add a concrete before/after fix to `references/edit-library.md`.
3. Adjust scoring weights in `references/rubric.md` if needed.