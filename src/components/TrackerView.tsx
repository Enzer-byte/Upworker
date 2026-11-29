"use client";

import React, { useMemo, useState } from "react";
import type { OutcomeStatus, ProposalRecord } from "@/lib/types";
import {
  ExternalLinkIcon,
  FileTextIcon,
  SearchIcon,
} from "@/components/Icons";

interface TrackerViewProps {
  proposals: ProposalRecord[];
  isLoading: boolean;
  onUpdateOutcome: (id: string, status: OutcomeStatus) => Promise<void>;
  onOpenProposal: (proposal: ProposalRecord) => void;
}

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

export function TrackerView({
  proposals,
  isLoading,
  onUpdateOutcome,
  onOpenProposal,
}: TrackerViewProps) {
  const [statusFilter, setStatusFilter] = useState<OutcomeStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = proposals.length;
    const sent = proposals.filter((p) =>
      ["sent", "viewed", "interview", "hired"].includes(p.outcomeStatus)
    ).length;
    const viewed = proposals.filter((p) =>
      ["viewed", "interview", "hired"].includes(p.outcomeStatus)
    ).length;
    const interviews = proposals.filter((p) =>
      ["interview", "hired"].includes(p.outcomeStatus)
    ).length;
    const hired = proposals.filter((p) => p.outcomeStatus === "hired").length;
    return { total, sent, viewed, interviews, hired };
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

  const handleStatusClick = async (id: string, status: OutcomeStatus) => {
    setUpdatingId(id);
    try {
      await onUpdateOutcome(id, status);
    } finally {
      setUpdatingId((prev) => (prev === id ? null : prev));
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

                {/* One-tap Outcome Status Pills */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.08] pt-3">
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
                        onClick={() => handleStatusClick(item.id, opt.value)}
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
