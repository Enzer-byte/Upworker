"use client";

import React, { useCallback, useMemo, useState } from "react";
import type {
  GeneratedReply,
  GenerateReplyRequest,
  ReplyTone,
} from "@/lib/types";
import {
  AlertTriangleIcon,
  CheckIcon,
  CopyIcon,
  MessageSquareIcon,
  RefreshIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "@/components/Icons";

const SAMPLE_CLIENT_QUESTION = `Thanks for the proposal! Before we hop on a call, quick technical question:

We have a 4-email Abandoned Cart flow in Klaviyo, but we want to branch it by product category (our Hero Serum vs. everything else) and also suppress anyone who already bought from our Bestsellers campaign in the last 7 days.

Would you handle that with a Trigger Split or a Conditional Split, and how would you structure the suppression logic without hurting deliverability?`;

const SAMPLE_JOB_CONTEXT =
  "DTC Skincare · Klaviyo + Shopify Plus · $120k/mo email revenue target · Wants flow architecture + deliverability hygiene";

const TONE_OPTIONS: Array<{
  value: ReplyTone;
  label: string;
  hint: string;
}> = [
  {
    value: "technical_deep_dive",
    label: "Technical Deep-Dive",
    hint: "Architecture + exact split logic",
  },
  {
    value: "concise_executive",
    label: "Concise Executive",
    hint: "Short, direct decision-maker framing",
  },
  {
    value: "audit_followup",
    label: "Audit Follow-Up",
    hint: "Diagnostic check + next-step CTA",
  },
  {
    value: "answer_and_pivot",
    label: "Answer & Pivot (15m Call)",
    hint: "Answer each question, pivot to Upwork call",
  },
  {
    value: "three_day_followup",
    label: "3-Day Follow-Up",
    hint: "Day 1 / Day 2 / Day 3 silent-lead sequence",
  },
];

function computeSentenceMetrics(text: string) {
  const cleaned = text.trim();
  if (!cleaned) return [];
  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return rawSentences.map((sentence, idx) => {
    const words = sentence.split(/\s+/).filter(Boolean).length;
    return { index: idx + 1, words };
  });
}

export function ReplyAssistantView() {
  const [clientMessage, setClientMessage] = useState("");
  const [jobContext, setJobContext] = useState("");
  const [tone, setTone] = useState<ReplyTone>("technical_deep_dive");
  const [isDrafting, setIsDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reply, setReply] = useState<GeneratedReply | null>(null);
  const [editedBody, setEditedBody] = useState("");
  const [copied, setCopied] = useState(false);

  const handleLoadSample = () => {
    setClientMessage(SAMPLE_CLIENT_QUESTION);
    setJobContext(SAMPLE_JOB_CONTEXT);
  };

  const handleDraftReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientMessage.trim() || isDrafting) return;
    setIsDrafting(true);
    setError(null);

    try {
      const payload: GenerateReplyRequest = {
        clientMessage: clientMessage.trim(),
        jobContext: jobContext.trim() || undefined,
        tone,
      };

      const res = await fetch("/api/replies/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as
        | GeneratedReply
        | { reply?: GeneratedReply; error?: string };

      if (!res.ok) {
        throw new Error(
          ("error" in data && data.error) ||
            `Reply generation failed (${res.status})`
        );
      }

      const generated =
        "reply" in data && data.reply
          ? data.reply
          : (data as GeneratedReply);

      setReply(generated);
      setEditedBody(generated.body);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not draft reply. Please try again."
      );
    } finally {
      setIsDrafting(false);
    }
  };

  const handleCopy = useCallback(async () => {
    const text = editedBody.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }, [editedBody]);

  const sentenceMetrics = useMemo(
    () => computeSentenceMetrics(editedBody),
    [editedBody]
  );

  const maxSentenceWords = useMemo(
    () => Math.max(25, ...sentenceMetrics.map((s) => s.words)),
    [sentenceMetrics]
  );

  const liveWordCount = useMemo(() => {
    const trimmed = editedBody.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [editedBody]);

  return (
    <div
      className={`grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start ${
        reply ? "pb-20 md:pb-0" : ""
      }`}
    >
      {/* Left Column: Client Message & Tone Controls */}
      <div className="space-y-4 lg:col-span-5">
        <section
          aria-label="Client Interview Question Input"
          className="rounded-xl border border-[#E5E3DC] bg-white p-5 sm:p-6"
        >
          <form onSubmit={handleDraftReply} className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-serif text-2xl tracking-tight text-[#141413]">
                  Client Reply Assistant
                </h2>
                <p className="mt-0.5 text-xs text-[#575652]">
                  Paste a client message or interview question to draft a proof-backed reply.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] px-3 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:border-[#D4D1C8] hover:bg-[#F2F0EB]"
              >
                <SparklesIcon className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Load Sample Client Question
              </button>
            </div>

            <div>
              <label
                htmlFor="client-message-input"
                className="mb-1.5 block text-xs font-medium text-[#575652]"
              >
                Client Message / Interview Question
              </label>
              <textarea
                id="client-message-input"
                value={clientMessage}
                onChange={(e) => setClientMessage(e.target.value)}
                placeholder="Paste the client's Upwork reply, technical question, or interview prompt..."
                rows={7}
                className="min-h-[170px] w-full resize-y rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] px-3.5 py-3 text-sm leading-relaxed text-[#141413] placeholder:text-[#8C8A82] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]/25"
              />
            </div>

            <div>
              <label
                htmlFor="reply-job-context-input"
                className="mb-1.5 block text-xs font-medium text-[#575652]"
              >
                Job Context (optional)
              </label>
              <input
                id="reply-job-context-input"
                type="text"
                value={jobContext}
                onChange={(e) => setJobContext(e.target.value)}
                placeholder="e.g., DTC skincare, Klaviyo + Shopify, 14% attribution..."
                className="min-h-[40px] w-full rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] px-3.5 py-2 text-sm text-[#141413] placeholder:text-[#8C8A82] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]/25"
              />
            </div>

            {/* 3 Tone Pills */}
            <div>
              <span className="mb-2 block text-xs font-medium text-[#575652]">
                Reply Tone
              </span>
              <div
                role="radiogroup"
                aria-label="Reply Tone"
                className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3"
              >
                {TONE_OPTIONS.map((opt) => {
                  const isSelected = tone === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setTone(opt.value)}
                      className={`flex min-h-[40px] flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#141413]"
                          : "border-[#E5E3DC] bg-[#F9F8F6] text-[#575652] hover:border-[#D4D1C8] hover:text-[#141413]"
                      }`}
                    >
                      <span
                        className={`text-xs font-semibold ${
                          isSelected ? "text-[#1D4ED8]" : "text-[#141413]"
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span className="mt-0.5 text-[10px] text-[#8C8A82]">
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]"
              >
                <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!clientMessage.trim() || isDrafting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isDrafting ? (
                <>
                  <RefreshIcon className="h-4 w-4 animate-spin" />
                  Drafting Reply...
                </>
              ) : (
                <>
                  <MessageSquareIcon className="h-4 w-4" />
                  Draft Humanized Reply
                </>
              )}
            </button>
          </form>
        </section>
      </div>

      {/* Right Column: Drafted Reply, Matched Proof, Rhythm Chart & Telemetry */}
      <section
        aria-label="Drafted Reply Studio"
        className="space-y-4 lg:col-span-7"
      >
        {!reply ? (
          <div className="rounded-xl border border-dashed border-[#D4D1C8] bg-white p-6 sm:p-8">
            <div className="max-w-lg space-y-3">
              <p className="font-mono text-[11px] font-medium text-[#1D4ED8]">
                Reply Assistant Standby
              </p>
              <h3 className="font-serif text-2xl tracking-tight text-[#141413]">
                Turn client follow-ups into proof-locked, human-cadence replies.
              </h3>
              <p className="text-sm leading-relaxed text-[#575652]">
                Paste a client interview question or load the sample Klaviyo Trigger Split question to test tone switching, proof matching, and live sentence rhythm telemetry.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Matched Proof Chips */}
            {reply.matchedProof.length > 0 && (
              <div className="rounded-xl border border-[#E5E3DC] bg-white p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#575652]">
                    <ShieldCheckIcon className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span>Matched Proof Grounding</span>
                  </div>
                  {reply.isDemoMode && (
                    <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-mono text-[10px] font-medium text-[#B45309]">
                      Demo Mode
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {reply.matchedProof.map((proof) => (
                    <div
                      key={proof.id}
                      className="rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-[#0F766E]">
                        <span>{proof.clientOrBrand}</span>
                        <span className="font-mono text-[10px] font-normal text-[#575652]">
                          · {proof.esp}
                        </span>
                      </div>
                      {proof.lockedFacts.length > 0 && (
                        <div className="mt-0.5 font-mono text-[11px] text-[#141413]">
                          {proof.lockedFacts.slice(0, 2).join(" · ")}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Editable Reply + Rhythm Chart + Linter Telemetry */}
            <div className="space-y-4 rounded-xl border border-[#E5E3DC] bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-serif text-lg tracking-tight text-[#141413]">
                    Editable Reply Draft
                  </span>
                  <span className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono text-[10px] font-medium text-[#1D4ED8]">
                    {TONE_OPTIONS.find((t) => t.value === reply.tone)?.label ??
                      reply.tone}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="hidden min-h-[34px] items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1E40AF] md:inline-flex"
                >
                  {copied ? (
                    <>
                      <CheckIcon className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <CopyIcon className="h-3.5 w-3.5" />
                      Copy Reply
                    </>
                  )}
                </button>
              </div>

              <div>
                <label htmlFor="reply-body-editor" className="sr-only">
                  Editable Reply Body
                </label>
                <textarea
                  id="reply-body-editor"
                  value={editedBody}
                  onChange={(e) => setEditedBody(e.target.value)}
                  rows={9}
                  className="min-h-[200px] w-full resize-y rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] p-3.5 text-sm leading-relaxed text-[#141413] placeholder:text-[#8C8A82] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]/25"
                />
              </div>

              {/* Live Sentence Rhythm Bar Chart + Humanized Linter Telemetry */}
              <div className="rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#575652]">
                      Sentence Rhythm
                    </span>
                    <span className="rounded border border-[#E5E3DC] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#8C8A82] tabular-nums">
                      {sentenceMetrics.length} sentences
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[10px] text-[#8C8A82]">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[#0F766E]" />
                      8–25w
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[#8C8A82]" />
                      &lt;8w
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[#B45309]" />
                      &gt;25w
                    </span>
                  </div>
                </div>

                {/* Vertical Bar Chart */}
                <div
                  aria-label="Reply sentence length distribution"
                  className="flex h-16 items-end gap-1 rounded-md border border-[#E5E3DC] bg-white px-2.5 py-2"
                >
                  {sentenceMetrics.length === 0 ? (
                    <span className="m-auto font-mono text-[11px] text-[#8C8A82]">
                      No sentences detected
                    </span>
                  ) : (
                    sentenceMetrics.map((s) => {
                      const heightPct = Math.max(
                        14,
                        Math.round((s.words / maxSentenceWords) * 100)
                      );
                      const barColor =
                        s.words > 32
                          ? "bg-[#B91C1C]"
                          : s.words > 25
                            ? "bg-[#B45309]"
                            : s.words >= 8
                              ? "bg-[#0F766E]"
                              : "bg-[#8C8A82]";
                      return (
                        <div
                          key={s.index}
                          title={`S${s.index}: ${s.words} words`}
                          className="group relative flex h-full flex-1 items-end"
                        >
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full min-w-[4px] rounded-t-xs transition-[opacity,background-color] ${barColor} opacity-85 group-hover:opacity-100`}
                          />
                        </div>
                      );
                    })
                  )}
                </div>

                {/* 4-Cell Linter Telemetry */}
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <ReplyLintMetric
                    label="Word Count"
                    value={`${liveWordCount}`}
                    target="60–180"
                    ok={liveWordCount >= 40 && liveWordCount <= 220}
                  />
                  <ReplyLintMetric
                    label="Rhythm"
                    value={`${reply.lint.rhythmScore.toFixed(1)}/5`}
                    target="> 4.0"
                    ok={reply.lint.rhythmScore > 4.0}
                  />
                  <ReplyLintMetric
                    label="Locked Facts"
                    value={`${reply.lint.lockedFactsPreserved}/${reply.lint.lockedFactsTotal}`}
                    target="Preserved"
                    ok={
                      reply.lint.lockedFactsTotal === 0 ||
                      reply.lint.lockedFactsPreserved >=
                        reply.lint.lockedFactsTotal
                    }
                  />
                  <ReplyLintMetric
                    label="Banned"
                    value={`${reply.lint.bannedMatches.length}`}
                    target="0"
                    ok={reply.lint.bannedMatches.length === 0}
                  />
                </div>

                {reply.lint.issues.length > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t border-[#E5E3DC] pt-3">
                    {reply.lint.issues.map((issue, idx) => (
                      <li
                        key={`${issue.gate}-${idx}`}
                        className={`flex items-start gap-2 text-xs ${
                          issue.severity === "error"
                            ? "text-[#B91C1C]"
                            : "text-[#B45309]"
                        }`}
                      >
                        <AlertTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{issue.message}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Sticky Mobile Copy Reply Bar (< 768px) */}
      {reply && (
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E3DC] bg-white/95 px-3 py-2.5 backdrop-blur-sm md:hidden">
          <div className="mx-auto max-w-lg">
            <button
              type="button"
              onClick={handleCopy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white active:bg-[#1E40AF]"
            >
              {copied ? (
                <>
                  <CheckIcon className="h-4 w-4" />
                  Copied Reply
                </>
              ) : (
                <>
                  <CopyIcon className="h-4 w-4" />
                  Copy Reply
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ReplyLintMetric({
  label,
  value,
  target,
  ok,
}: {
  label: string;
  value: string;
  target: string;
  ok: boolean;
}) {
  return (
    <div className="rounded-md border border-[#E5E3DC] bg-white px-2.5 py-2">
      <div className="text-[11px] font-medium text-[#575652]">{label}</div>
      <div className="mt-0.5 flex items-baseline justify-between gap-1">
        <span
          className={`font-mono text-sm font-semibold tabular-nums ${
            ok ? "text-[#0F766E]" : "text-[#B45309]"
          }`}
        >
          {value}
        </span>
        <span className="font-mono text-[10px] text-[#8C8A82]">{target}</span>
      </div>
    </div>
  );
}
