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
          className="rounded-xl border border-white/[0.08] bg-[#111114] p-4 sm:p-5"
        >
          <form onSubmit={handleDraftReply} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-[#F4F4F5] sm:text-base">
                  Client Reply Assistant
                </h2>
                <p className="text-xs text-[#A1A1AA]">
                  Paste a client message or interview question to draft a proof-backed reply.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#18181B] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-white/[0.16]"
              >
                <SparklesIcon className="h-3.5 w-3.5 text-[#10B981]" />
                Load Sample Client Question
              </button>
            </div>

            <div>
              <label
                htmlFor="client-message-input"
                className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
              >
                Client Message / Interview Question
              </label>
              <textarea
                id="client-message-input"
                value={clientMessage}
                onChange={(e) => setClientMessage(e.target.value)}
                placeholder="Paste the client's Upwork reply, technical question, or interview prompt..."
                rows={7}
                className="min-h-[170px] w-full resize-y rounded-lg border border-white/[0.08] bg-[#09090B] px-3.5 py-3 text-sm leading-relaxed text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#10B981]/60 focus:outline-none focus:ring-1 focus:ring-[#10B981]/40"
              />
            </div>

            <div>
              <label
                htmlFor="reply-job-context-input"
                className="mb-1.5 block text-xs font-medium text-[#A1A1AA]"
              >
                Job Context (optional)
              </label>
              <input
                id="reply-job-context-input"
                type="text"
                value={jobContext}
                onChange={(e) => setJobContext(e.target.value)}
                placeholder="e.g., DTC skincare, Klaviyo + Shopify, 14% attribution..."
                className="min-h-[40px] w-full rounded-lg border border-white/[0.08] bg-[#09090B] px-3.5 py-2 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#10B981]/60 focus:outline-none focus:ring-1 focus:ring-[#10B981]/40"
              />
            </div>

            {/* 3 Tone Pills */}
            <div>
              <span className="mb-2 block text-xs font-medium text-[#A1A1AA]">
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
                          ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#F4F4F5]"
                          : "border-white/[0.08] bg-[#09090B] text-[#A1A1AA] hover:border-white/[0.16] hover:text-[#F4F4F5]"
                      }`}
                    >
                      <span
                        className={`text-xs font-semibold ${
                          isSelected ? "text-[#10B981]" : "text-[#F4F4F5]"
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span className="mt-0.5 text-[10px] text-[#71717A]">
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
                className="flex items-start gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444]"
              >
                <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!clientMessage.trim() || isDrafting}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-45"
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
          <div className="rounded-xl border border-dashed border-white/[0.12] bg-[#111114]/70 p-6 sm:p-8">
            <div className="max-w-lg space-y-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
                Reply Assistant Standby
              </p>
              <h3 className="text-lg font-semibold tracking-tight text-[#F4F4F5]">
                Turn client follow-ups into proof-locked, human-cadence replies.
              </h3>
              <p className="text-sm leading-relaxed text-[#A1A1AA]">
                Paste a client interview question or load the sample Klaviyo Trigger Split question to test tone switching, proof matching, and live sentence rhythm telemetry.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Matched Proof Chips */}
            {reply.matchedProof.length > 0 && (
              <div className="rounded-xl border border-white/[0.08] bg-[#111114] p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#A1A1AA]">
                    <ShieldCheckIcon className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>Matched Proof Grounding</span>
                  </div>
                  {reply.isDemoMode && (
                    <span className="rounded border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[#F59E0B]">
                      Demo Mode
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {reply.matchedProof.map((proof) => (
                    <div
                      key={proof.id}
                      className="rounded-lg border border-[#10B981]/25 bg-[#18181B] px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-[#10B981]">
                        <span>{proof.clientOrBrand}</span>
                        <span className="font-mono text-[10px] font-normal text-[#71717A]">
                          · {proof.esp}
                        </span>
                      </div>
                      {proof.lockedFacts.length > 0 && (
                        <div className="mt-0.5 font-mono text-[11px] text-[#F4F4F5]">
                          {proof.lockedFacts.slice(0, 2).join(" · ")}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Editable Reply + Rhythm Chart + Linter Telemetry */}
            <div className="rounded-xl border border-white/[0.08] bg-[#111114] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F4F4F5]">
                    Editable Reply Draft
                  </span>
                  <span className="rounded bg-[#18181B] px-2 py-0.5 font-mono text-[10px] text-[#10B981]">
                    {TONE_OPTIONS.find((t) => t.value === reply.tone)?.label ??
                      reply.tone}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="hidden min-h-[34px] items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-[#34D399] md:inline-flex"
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
                  className="min-h-[200px] w-full resize-y rounded-lg border border-white/[0.08] bg-[#09090B] p-3.5 text-sm leading-relaxed text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#10B981]/60 focus:outline-none focus:ring-1 focus:ring-[#10B981]/40"
                />
              </div>

              {/* Live Sentence Rhythm Bar Chart + Humanized Linter Telemetry */}
              <div className="rounded-lg border border-white/[0.08] bg-[#09090B] p-3.5">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      Sentence Rhythm
                    </span>
                    <span className="rounded bg-[#18181B] px-1.5 py-0.5 font-mono text-[10px] text-[#71717A] tabular-nums">
                      {sentenceMetrics.length} sentences
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[10px] text-[#71717A]">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[#10B981]" />
                      8–25w
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[#71717A]" />
                      &lt;8w
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs bg-[#F59E0B]" />
                      &gt;25w
                    </span>
                  </div>
                </div>

                {/* Vertical Bar Chart */}
                <div
                  aria-label="Reply sentence length distribution"
                  className="flex h-16 items-end gap-1 rounded-md border border-white/[0.06] bg-[#111114] px-2.5 py-2"
                >
                  {sentenceMetrics.length === 0 ? (
                    <span className="m-auto font-mono text-[11px] text-[#71717A]">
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
                          ? "bg-[#EF4444]"
                          : s.words > 25
                            ? "bg-[#F59E0B]"
                            : s.words >= 8
                              ? "bg-[#10B981]"
                              : "bg-[#71717A]";
                      return (
                        <div
                          key={s.index}
                          title={`S${s.index}: ${s.words} words`}
                          className="group relative flex h-full flex-1 items-end"
                        >
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full min-w-[4px] rounded-t-xs transition-all ${barColor} opacity-85 group-hover:opacity-100`}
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
                  <ul className="mt-3 space-y-1.5 border-t border-white/[0.08] pt-3">
                    {reply.lint.issues.map((issue, idx) => (
                      <li
                        key={`${issue.gate}-${idx}`}
                        className={`flex items-start gap-2 text-xs ${
                          issue.severity === "error"
                            ? "text-[#EF4444]"
                            : "text-[#F59E0B]"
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
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#111114]/95 px-3 py-2.5 backdrop-blur-md md:hidden">
          <div className="mx-auto max-w-lg">
            <button
              type="button"
              onClick={handleCopy}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#09090B] active:bg-[#34D399]"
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
    <div className="rounded-md border border-white/[0.06] bg-[#111114] px-2.5 py-2">
      <div className="text-[11px] font-medium text-[#A1A1AA]">{label}</div>
      <div className="mt-0.5 flex items-baseline justify-between gap-1">
        <span
          className={`font-mono text-sm font-semibold tabular-nums ${
            ok ? "text-[#10B981]" : "text-[#F59E0B]"
          }`}
        >
          {value}
        </span>
        <span className="font-mono text-[10px] text-[#71717A]">{target}</span>
      </div>
    </div>
  );
}
