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
    activeClass: "border-[#D4D1C8] bg-[#F2F0EB] text-[#141413]",
  },
  {
    value: "sent",
    label: "Sent",
    activeClass: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]",
  },
  {
    value: "viewed",
    label: "Viewed",
    activeClass: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
  },
  {
    value: "interview",
    label: "Interview",
    activeClass: "border-[#0F766E] bg-[#0F766E] text-white",
  },
  {
    value: "hired",
    label: "Hired",
    activeClass: "border-[#1D4ED8] bg-[#1D4ED8] text-white",
  },
  {
    value: "archived",
    label: "Archived",
    activeClass: "border-[#E5E3DC] bg-[#F9F8F6] text-[#8C8A82]",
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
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
        className="rounded-xl border border-[#E5E3DC] bg-white p-5"
      >
        <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-xl tracking-tight text-[#141413]">
            Connects ROI &amp; Angle Analytics
          </h2>
          <span className="font-mono text-[11px] text-[#8C8A82]">
            Replies = Viewed, Interview, or Hired
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          {/* Left: Connects ROI Metrics */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-2">
            <div className="rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] p-3">
              <div className="text-[11px] font-medium text-[#575652]">
                Total Connects Spent
              </div>
              <div className="mt-1 font-serif text-2xl text-[#141413] tabular-nums">
                {stats.totalConnectsSpent}
              </div>
            </div>

            <div className="rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] p-3">
              <div className="text-[11px] font-medium text-[#575652]">
                Avg Connects / Reply
              </div>
              <div className="mt-1 font-serif text-2xl text-[#0F766E] tabular-nums">
                {stats.avgConnectsPerReply}
              </div>
            </div>

            <div className="col-span-2 rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] p-3 sm:col-span-1 lg:col-span-2">
              <div className="text-[11px] font-medium text-[#575652]">
                Boosted vs. Organic Reply Rate
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1.5">
                  <div className="flex items-center gap-1 font-mono text-[10px] font-semibold text-[#B45309]">
                    <ZapIcon className="h-3 w-3" />
                    Boosted
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-[#141413] tabular-nums">
                    {formatRate(stats.boostedReplyCount, stats.boostedSentCount)}
                    <span className="ml-1 text-[10px] font-normal text-[#575652]">
                      ({stats.boostedReplyCount}/{stats.boostedSentCount})
                    </span>
                  </div>
                </div>
                <div className="rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1.5">
                  <div className="font-mono text-[10px] font-semibold text-[#575652]">
                    Organic
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-[#141413] tabular-nums">
                    {formatRate(stats.organicReplyCount, stats.organicSentCount)}
                    <span className="ml-1 text-[10px] font-normal text-[#575652]">
                      ({stats.organicReplyCount}/{stats.organicSentCount})
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Proposal Angle Breakdown */}
          <div className="rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] p-3.5 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#575652]">
                Reply &amp; Interview Breakdown by Angle
              </span>
              <span className="font-mono text-[10px] text-[#8C8A82]">
                Sent · Replies · Interviews
              </span>
            </div>
            <div className="space-y-3">
              {stats.angleBreakdown.map((row) => {
                const replyPct =
                  row.sent > 0 ? Math.round((row.replies / row.sent) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#141413]">
                        {row.label}
                      </span>
                      <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                        <span className="text-[#575652]">{row.sent} sent</span>
                        <span className="text-[#0F766E]">
                          {row.replies} replies ({formatRate(row.replies, row.sent)})
                        </span>
                        <span className="text-[#B45309]">
                          {row.interviews} int
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E3DC]">
                      <div
                        style={{ width: `${replyPct}%` }}
                        className="h-full rounded-full bg-[#1D4ED8] transition-[width]"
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
        className="rounded-xl border border-[#E5E3DC] bg-white p-3.5 sm:p-4"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 md:max-w-xs">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8A82]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search job title, ESP, vertical..."
              className="min-h-[40px] w-full rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] pl-9 pr-3 text-sm text-[#141413] placeholder:text-[#8C8A82] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]/25"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                statusFilter === "all"
                  ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border-[#E5E3DC] bg-[#F9F8F6] text-[#575652] hover:border-[#D4D1C8] hover:text-[#141413]"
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
                    ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                    : "border-[#E5E3DC] bg-[#F9F8F6] text-[#575652] hover:border-[#D4D1C8] hover:text-[#141413]"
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
          <div className="rounded-xl border border-[#E5E3DC] bg-white p-8 text-center text-sm text-[#575652]">
            Loading saved proposals...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4D1C8] bg-white p-8 text-center">
            <FileTextIcon className="mx-auto h-6 w-6 text-[#8C8A82]" />
            <p className="mt-2 font-serif text-lg text-[#141413]">
              No matching proposals
            </p>
            <p className="mt-1 text-xs text-[#575652]">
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
                className="rounded-xl border border-[#E5E3DC] bg-white p-4 sm:p-5 transition-colors hover:border-[#D4D1C8]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#0F766E] tabular-nums">
                        Fit {item.analysis.fitScore}/100
                      </span>
                      <span className="text-xs text-[#575652]">
                        · {item.analysis.clientVertical}
                      </span>
                      {item.analysis.detectedEsps.slice(0, 3).map((esp) => (
                        <span
                          key={esp}
                          className="rounded border border-[#E5E3DC] bg-[#F2F0EB] px-1.5 py-0.5 font-mono text-[10px] text-[#141413]"
                        >
                          {esp}
                        </span>
                      ))}
                      {item.connectsSpent !== null &&
                        item.connectsSpent !== undefined && (
                          <span className="rounded border border-[#E5E3DC] bg-[#F9F8F6] px-1.5 py-0.5 font-mono text-[10px] text-[#575652] tabular-nums">
                            {item.connectsSpent} Connects
                          </span>
                        )}
                      {item.isBoosted && (
                        <span className="inline-flex items-center gap-1 rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B45309]">
                          <ZapIcon className="h-2.5 w-2.5" />
                          Boosted
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 font-serif text-lg tracking-tight text-[#141413] sm:text-xl">
                      {item.jobTitle}
                    </h3>

                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#8C8A82]">
                      <span>
                        {new Date(item.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                      {activeAngle && (
                        <span className="text-[#575652]">
                          Angle: {activeAngle.label}
                        </span>
                      )}
                      {item.jobUrl && (
                        <a
                          href={item.jobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline"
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
                    className="min-h-[36px] shrink-0 rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] px-3 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:border-[#D4D1C8] hover:bg-[#F2F0EB]"
                  >
                    Open in Studio
                  </button>
                </div>

                {/* One-tap Outcome Status Pills + Inline Connects & Boosted Controls */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E5E3DC] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-medium text-[#8C8A82]">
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
                              : "border-[#E5E3DC] bg-[#F9F8F6] text-[#575652] hover:border-[#D4D1C8] hover:text-[#141413]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-[#F9F8F6] px-2 py-1">
                      <label
                        htmlFor={`tracker-connects-${item.id}`}
                        className="font-mono text-[10px] text-[#575652]"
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
                        className="h-6 w-12 rounded border border-[#E5E3DC] bg-white px-1 text-center font-mono text-xs text-[#141413] placeholder:text-[#8C8A82] tabular-nums focus:border-[#1D4ED8] focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={updatingId === item.id}
                      aria-pressed={item.isBoosted}
                      onClick={() => void handleToggleBoosted(item)}
                      className={`inline-flex min-h-[30px] items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                        item.isBoosted
                          ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                          : "border-[#E5E3DC] bg-[#F9F8F6] text-[#8C8A82] hover:border-[#D4D1C8] hover:text-[#141413]"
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
    <div className="rounded-xl border border-[#E5E3DC] bg-white px-4 py-3">
      <div className="text-xs font-medium text-[#575652]">{label}</div>
      <div
        className={`mt-1 font-serif text-3xl leading-none tabular-nums ${
          accent && value > 0 ? "text-[#1D4ED8]" : "text-[#141413]"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
