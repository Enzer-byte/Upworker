"use client";

import React, { useMemo, useState } from "react";
import type { OutcomeStatus, ProposalAngle, ProposalRecord } from "@/lib/types";
import type { OutcomeUpdateInput } from "@/components/GenerateView";
import {
  ExternalLinkIcon,
  FileTextIcon,
  SearchIcon,
  ZapIcon,
} from "@/components/Icons";

interface TrackerViewProps {
  proposals: ProposalRecord[];
  isLoading: boolean;
  onUpdateOutcome: (id: string, update: OutcomeUpdateInput) => Promise<void>;
  onOpenProposal: (proposal: ProposalRecord) => void;
}

const ANGLE_LABELS: Array<ProposalAngle["label"]> = [
  "Diagnosis-First",
  "Proof-Led",
  "Audit / Loom Hook",
];

const SENT_STATUSES: OutcomeStatus[] = ["sent", "viewed", "interview", "hired"];
const REPLY_STATUSES: OutcomeStatus[] = ["viewed", "interview", "hired"];
const INTERVIEW_STATUSES: OutcomeStatus[] = ["interview", "hired"];

const OUTCOME_OPTIONS: Array<{
  value: OutcomeStatus;
  label: string;
  activeClass: string;
}> = [
  {
    value: "draft",
    label: "Draft",
    activeClass: "border-white/[0.16] bg-[#18181B] text-[#F4F4F5]",
  },
  {
    value: "sent",
    label: "Sent",
    activeClass: "border-[#10B981]/35 bg-[#10B981]/15 text-[#10B981]",
  },
  {
    value: "viewed",
    label: "Viewed",
    activeClass: "border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]",
  },
  {
    value: "interview",
    label: "Interview",
    activeClass: "border-[#10B981] bg-[#10B981] text-[#09090B]",
  },
  {
    value: "hired",
    label: "Hired",
    activeClass: "border-[#F4F4F5] bg-[#F4F4F5] text-[#09090B]",
  },
  {
    value: "archived",
    label: "Archived",
    activeClass: "border-white/[0.08] bg-[#09090B] text-[#71717A]",
  },
];

function formatRate(numerator: number, denominator: number): string {
  if (denominator === 0) return "—";
  return `${Math.round((numerator / denominator) * 100)}%`;
}

export function TrackerView({
  proposals,
  isLoading,
  onUpdateOutcome,
  onOpenProposal,
}: TrackerViewProps) {
  const [statusFilter, setStatusFilter] = useState<OutcomeStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [connectsDrafts, setConnectsDrafts] = useState<Record<string, string>>({});

  const stats = useMemo(() => {
    const total = proposals.length;
    const sent = proposals.filter((p) =>
      SENT_STATUSES.includes(p.outcomeStatus)
    ).length;
    const viewed = proposals.filter((p) =>
      REPLY_STATUSES.includes(p.outcomeStatus)
    ).length;
    const interviews = proposals.filter((p) =>
      INTERVIEW_STATUSES.includes(p.outcomeStatus)
    ).length;
    const hired = proposals.filter((p) => p.outcomeStatus === "hired").length;

    const totalConnectsSpent = proposals.reduce(
      (sum, p) => sum + (p.connectsSpent ?? 0),
      0
    );
    const avgConnectsPerReply =
      viewed > 0 ? (totalConnectsSpent / viewed).toFixed(1) : "—";

    const sentProposals = proposals.filter((p) =>
      SENT_STATUSES.includes(p.outcomeStatus)
    );
    const boostedSent = sentProposals.filter((p) => p.isBoosted);
    const boostedReplies = boostedSent.filter((p) =>
      REPLY_STATUSES.includes(p.outcomeStatus)
    );
    const organicSent = sentProposals.filter((p) => !p.isBoosted);
    const organicReplies = organicSent.filter((p) =>
      REPLY_STATUSES.includes(p.outcomeStatus)
    );

    const angleBreakdown = ANGLE_LABELS.map((label) => {
      const matching = sentProposals.filter((p) => {
        const active = p.angles[p.activeAngleIndex] ?? p.angles[0];
        return active?.label === label;
      });
      const replies = matching.filter((p) =>
        REPLY_STATUSES.includes(p.outcomeStatus)
      ).length;
      const angleInterviews = matching.filter((p) =>
        INTERVIEW_STATUSES.includes(p.outcomeStatus)
      ).length;
      return {
        label,
        sent: matching.length,
        replies,
        interviews: angleInterviews,
      };
    });

    return {
      total,
      sent,
      viewed,
      interviews,
      hired,
      totalConnectsSpent,
      avgConnectsPerReply,
      boostedSentCount: boostedSent.length,
      boostedReplyCount: boostedReplies.length,
      organicSentCount: organicSent.length,
      organicReplyCount: organicReplies.length,
      angleBreakdown,
    };
  }, [proposals]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return proposals.filter((item) => {
      if (statusFilter !== "all" && item.outcomeStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.jobTitle,
        item.analysis.clientVertical,
        ...item.analysis.detectedEsps,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [proposals, statusFilter, query]);

  const handleStatusClick = async (
    item: ProposalRecord,
    status: OutcomeStatus
  ) => {
    setUpdatingId(item.id);
    try {
      await onUpdateOutcome(item.id, {
        outcomeStatus: status,
        connectsSpent: item.connectsSpent,
        isBoosted: item.isBoosted,
      });
    } finally {
      setUpdatingId((prev) => (prev === item.id ? null : prev));
    }
  };

  const handleToggleBoosted = async (item: ProposalRecord) => {
    setUpdatingId(item.id);
    try {
      await onUpdateOutcome(item.id, {
        outcomeStatus: item.outcomeStatus,
        connectsSpent: item.connectsSpent,
        isBoosted: !item.isBoosted,
      });
    } finally {
      setUpdatingId((prev) => (prev === item.id ? null : prev));
    }
  };

  const handleCommitConnects = async (item: ProposalRecord) => {
    const raw = connectsDrafts[item.id];
    if (raw === undefined) return;
    const trimmed = raw.trim();
    const parsed =
      trimmed === ""
        ? null
        : Number.isFinite(Number(trimmed)) && Number(trimmed) >= 0
          ? Math.floor(Number(trimmed))
          : item.connectsSpent;
    if (parsed === item.connectsSpent) return;

    setUpdatingId(item.id);
    try {
      await onUpdateOutcome(item.id, {
        outcomeStatus: item.outcomeStatus,
        connectsSpent: parsed,
        isBoosted: item.isBoosted,
      });
    } finally {
      setUpdatingId((prev) => (prev === item.id ? null : prev));
    }
  };

  return (
    <div className="space-y-5">
      {/* Conversion Summary Strip */}
      <section aria-label="Conversion Summary">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <SummaryCard label="Total" value={stats.total} />
          <SummaryCard label="Sent" value={stats.sent} />
          <SummaryCard label="Viewed" value={stats.viewed} />
          <SummaryCard label="Interviews" value={stats.interviews} accent />
          <SummaryCard label="Hired" value={stats.hired} accent />
        </div>
      </section>

      {/* Connects ROI & Angle Analytics */}
      <section
        aria-label="Connects ROI and Angle Analytics"
        className="rounded-xl border border-white/[0.08] bg-[#111114] p-4"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F4F4F5]">
            Connects ROI &amp; Angle Analytics
          </h2>
          <span className="font-mono text-[11px] text-[#71717A]">
            Replies = Viewed, Interview, or Hired
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Left: Connects ROI Metrics */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-2">
            <div className="rounded-lg border border-white/[0.08] bg-[#09090B] p-3">
              <div className="text-[11px] font-medium text-[#A1A1AA]">
                Total Connects Spent
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[#F4F4F5] tabular-nums">
                {stats.totalConnectsSpent}
              </div>
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#09090B] p-3">
              <div className="text-[11px] font-medium text-[#A1A1AA]">
                Avg Connects / Reply
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[#10B981] tabular-nums">
                {stats.avgConnectsPerReply}
              </div>
            </div>

            <div className="col-span-2 rounded-lg border border-white/[0.08] bg-[#09090B] p-3 sm:col-span-1 lg:col-span-2">
              <div className="text-[11px] font-medium text-[#A1A1AA]">
                Boosted vs. Organic Reply Rate
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <div className="rounded border border-[#F59E0B]/25 bg-[#F59E0B]/10 px-2.5 py-1.5">
                  <div className="flex items-center gap-1 font-mono text-[10px] font-semibold text-[#F59E0B]">
                    <ZapIcon className="h-3 w-3" />
                    Boosted
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-[#F4F4F5] tabular-nums">
                    {formatRate(stats.boostedReplyCount, stats.boostedSentCount)}
                    <span className="ml-1 text-[10px] font-normal text-[#A1A1AA]">
                      ({stats.boostedReplyCount}/{stats.boostedSentCount})
                    </span>
                  </div>
                </div>
                <div className="rounded border border-white/[0.08] bg-[#18181B] px-2.5 py-1.5">
                  <div className="font-mono text-[10px] font-semibold text-[#A1A1AA]">
                    Organic
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-[#F4F4F5] tabular-nums">
                    {formatRate(stats.organicReplyCount, stats.organicSentCount)}
                    <span className="ml-1 text-[10px] font-normal text-[#A1A1AA]">
                      ({stats.organicReplyCount}/{stats.organicSentCount})
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Proposal Angle Breakdown */}
          <div className="rounded-lg border border-white/[0.08] bg-[#09090B] p-3 lg:col-span-7">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#A1A1AA]">
                Reply &amp; Interview Breakdown by Angle
              </span>
              <span className="font-mono text-[10px] text-[#71717A]">
                Sent · Replies · Interviews
              </span>
            </div>
            <div className="space-y-2.5">
              {stats.angleBreakdown.map((row) => {
                const replyPct =
                  row.sent > 0 ? Math.round((row.replies / row.sent) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#F4F4F5]">
                        {row.label}
                      </span>
                      <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                        <span className="text-[#A1A1AA]">{row.sent} sent</span>
                        <span className="text-[#10B981]">
                          {row.replies} replies ({formatRate(row.replies, row.sent)})
                        </span>
                        <span className="text-[#F59E0B]">
                          {row.interviews} int
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#18181B]">
                      <div
                        style={{ width: `${replyPct}%` }}
                        className="h-full rounded-full bg-[#10B981] transition-all"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section
        aria-label="Filter Proposals"
        className="rounded-xl border border-white/[0.08] bg-[#111114] p-3.5 sm:p-4"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 md:max-w-xs">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search job title, ESP, vertical..."
              className="min-h-[40px] w-full rounded-lg border border-white/[0.08] bg-[#09090B] pl-9 pr-3 text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:border-[#10B981]/60 focus:outline-none focus:ring-1 focus:ring-[#10B981]/40"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                statusFilter === "all"
                  ? "border-white/[0.16] bg-[#18181B] text-[#F4F4F5]"
                  : "border-white/[0.08] bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5]"
              }`}
            >
              All ({proposals.length})
            </button>
            {OUTCOME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  statusFilter === opt.value
                    ? "border-white/[0.16] bg-[#18181B] text-[#F4F4F5]"
                    : "border-white/[0.08] bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Proposals List */}
      <section aria-label="Saved Proposals" className="space-y-3">
        {isLoading ? (
          <div className="rounded-xl border border-white/[0.08] bg-[#111114] p-8 text-center text-sm text-[#A1A1AA]">
            Loading saved proposals...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.12] bg-[#111114]/70 p-8 text-center">
            <FileTextIcon className="mx-auto h-6 w-6 text-[#71717A]" />
            <p className="mt-2 text-sm font-medium text-[#F4F4F5]">
              No matching proposals
            </p>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              {proposals.length === 0
                ? "Generate your first proposal in the Studio tab to start tracking outcomes."
                : "Try clearing your search or status filter."}
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const activeAngle =
              item.angles[item.activeAngleIndex] ?? item.angles[0];
            const connectsValue =
              connectsDrafts[item.id] !== undefined
                ? connectsDrafts[item.id]
                : item.connectsSpent !== null && item.connectsSpent !== undefined
                  ? String(item.connectsSpent)
                  : "";

            return (
              <article
                key={item.id}
                className="rounded-xl border border-white/[0.08] bg-[#111114] p-4 transition-colors hover:border-white/[0.16]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#10B981] tabular-nums">
                        Fit {item.analysis.fitScore}/100
                      </span>
                      <span className="text-xs text-[#A1A1AA]">
                        · {item.analysis.clientVertical}
                      </span>
                      {item.analysis.detectedEsps.slice(0, 3).map((esp) => (
                        <span
                          key={esp}
                          className="rounded border border-white/[0.08] bg-[#18181B] px-1.5 py-0.5 font-mono text-[10px] text-[#F4F4F5]"
                        >
                          {esp}
                        </span>
                      ))}
                      {item.connectsSpent !== null &&
                        item.connectsSpent !== undefined && (
                          <span className="rounded border border-white/[0.08] bg-[#09090B] px-1.5 py-0.5 font-mono text-[10px] text-[#A1A1AA] tabular-nums">
                            {item.connectsSpent} Connects
                          </span>
                        )}
                      {item.isBoosted && (
                        <span className="inline-flex items-center gap-1 rounded border border-[#F59E0B]/35 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F59E0B]">
                          <ZapIcon className="h-2.5 w-2.5" />
                          Boosted
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 text-sm font-semibold text-[#F4F4F5] sm:text-base">
                      {item.jobTitle}
                    </h3>

                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#71717A]">
                      <span>
                        {new Date(item.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                      {activeAngle && (
                        <span className="text-[#A1A1AA]">
                          Angle: {activeAngle.label}
                        </span>
                      )}
                      {item.jobUrl && (
                        <a
                          href={item.jobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#10B981] hover:underline"
                        >
                          Job Post
                          <ExternalLinkIcon className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenProposal(item)}
                    className="min-h-[36px] shrink-0 rounded-lg border border-white/[0.08] bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-[#F4F4F5] transition-colors hover:border-white/[0.16]"
                  >
                    Open in Studio
                  </button>
                </div>

                {/* One-tap Outcome Status Pills + Inline Connects & Boosted Controls */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.08] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-medium text-[#71717A]">
                      Outcome:
                    </span>
                    {OUTCOME_OPTIONS.map((opt) => {
                      const isCurrent = item.outcomeStatus === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={updatingId === item.id}
                          onClick={() => handleStatusClick(item, opt.value)}
                          className={`min-h-[32px] rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                            isCurrent
                              ? opt.activeClass
                              : "border-white/[0.08] bg-[#09090B] text-[#A1A1AA] hover:border-white/[0.16] hover:text-[#F4F4F5]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#09090B] px-2 py-1">
                      <label
                        htmlFor={`tracker-connects-${item.id}`}
                        className="font-mono text-[10px] text-[#71717A]"
                      >
                        Connects
                      </label>
                      <input
                        id={`tracker-connects-${item.id}`}
                        type="number"
                        min={0}
                        max={999}
                        inputMode="numeric"
                        disabled={updatingId === item.id}
                        value={connectsValue}
                        onChange={(e) =>
                          setConnectsDrafts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        onBlur={() => void handleCommitConnects(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                        placeholder="16"
                        aria-label={`Connects spent for ${item.jobTitle}`}
                        className="h-6 w-12 rounded border border-white/[0.08] bg-[#18181B] px-1 text-center font-mono text-xs text-[#F4F4F5] placeholder:text-[#71717A] tabular-nums focus:border-[#10B981]/60 focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={updatingId === item.id}
                      aria-pressed={item.isBoosted}
                      onClick={() => void handleToggleBoosted(item)}
                      className={`inline-flex min-h-[30px] items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                        item.isBoosted
                          ? "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]"
                          : "border-white/[0.08] bg-[#09090B] text-[#71717A] hover:border-white/[0.16] hover:text-[#F4F4F5]"
                      }`}
                    >
                      <ZapIcon className="h-3 w-3" />
                      Boosted
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#111114] px-3.5 py-3">
      <div className="text-xs font-medium text-[#A1A1AA]">{label}</div>
      <div
        className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
          accent && value > 0 ? "text-[#10B981]" : "text-[#F4F4F5]"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
