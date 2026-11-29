"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type {
  KnowledgeBase,
  LintReport,
  OutcomeStatus,
  ProposalAngle,
  ProposalRecord,
  RefinementMode,
} from "@/lib/types";
import { GenerateView } from "@/components/GenerateView";
import { TrackerView } from "@/components/TrackerView";
import { ProofVaultView } from "@/components/ProofVaultView";
import { ShieldCheckIcon } from "@/components/Icons";

type ActiveTab = "generate" | "tracker" | "vault";

const LOCAL_STORAGE_KEY = "upwoker_demo_proposals_v1";

function readLocalProposals(): ProposalRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProposalRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalProposals(items: ProposalRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function ProposalWorkspace() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("generate");
  const [proposals, setProposals] = useState<ProposalRecord[]>([]);
  const [activeProposalId, setActiveProposalId] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [loadingProposals, setLoadingProposals] = useState<boolean>(true);

  const [knowledge, setKnowledge] = useState<KnowledgeBase | null>(null);
  const [loadingKnowledge, setLoadingKnowledge] = useState<boolean>(true);
  const [knowledgeError, setKnowledgeError] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isRefining, setIsRefining] = useState<boolean>(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const activeProposal =
    proposals.find((p) => p.id === activeProposalId) ?? null;

  // Load saved proposals
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoadingProposals(true);
      try {
        const res = await fetch("/api/proposals", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to fetch proposals");
        const data = (await res.json()) as
          | ProposalRecord[]
          | { proposals: ProposalRecord[]; isDemoMode?: boolean };

        if (cancelled) return;
        const list = Array.isArray(data) ? data : data.proposals ?? [];
        const demo = Array.isArray(data) ? false : Boolean(data.isDemoMode);
        setIsDemoMode(demo);

        if (demo && list.length === 0) {
          const cached = readLocalProposals();
          setProposals(cached);
        } else {
          setProposals(list);
          if (demo) writeLocalProposals(list);
        }
      } catch {
        if (cancelled) return;
        const cached = readLocalProposals();
        setProposals(cached);
        setIsDemoMode(true);
      } finally {
        if (!cancelled) setLoadingProposals(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load verified knowledge base
  useEffect(() => {
    let cancelled = false;
    const loadKnowledge = async () => {
      setLoadingKnowledge(true);
      setKnowledgeError(null);
      try {
        const res = await fetch("/api/knowledge", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as
          | KnowledgeBase
          | { knowledge: KnowledgeBase };
        if (cancelled) return;
        const kb = "knowledge" in data ? data.knowledge : data;
        setKnowledge(kb);
      } catch (err) {
        if (cancelled) return;
        setKnowledgeError(
          err instanceof Error
            ? `Could not load Proof Vault (${err.message}).`
            : "Could not load Proof Vault."
        );
      } finally {
        if (!cancelled) setLoadingKnowledge(false);
      }
    };
    void loadKnowledge();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistProposals = useCallback(
    (updater: (prev: ProposalRecord[]) => ProposalRecord[]) => {
      setProposals((prev) => {
        const next = updater(prev);
        if (isDemoMode) {
          writeLocalProposals(next);
        }
        return next;
      });
    },
    [isDemoMode]
  );

  const handleGenerate = async (payload: {
    rawJobText: string;
    jobUrl?: string;
    screeningQuestions?: string;
  }) => {
    setIsGenerating(true);
    setGenerateError(null);
    try {
      const res = await fetch("/api/proposals/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as
        | ProposalRecord
        | { proposal?: ProposalRecord; error?: string };

      if (!res.ok) {
        throw new Error(
          ("error" in data && data.error) ||
            `Generation failed (${res.status})`
        );
      }

      const created =
        "proposal" in data && data.proposal
          ? data.proposal
          : (data as ProposalRecord);

      setIsDemoMode(Boolean(created.isDemoMode));
      persistProposals((prev) => [
        created,
        ...prev.filter((p) => p.id !== created.id),
      ]);
      setActiveProposalId(created.id);
    } catch (err) {
      setGenerateError(
        err instanceof Error
          ? err.message
          : "Could not generate proposals. Please try again."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefine = async (mode: RefinementMode) => {
    if (!activeProposal) return;
    const angleIndex = activeProposal.activeAngleIndex;
    const currentAngle =
      activeProposal.angles[angleIndex] ?? activeProposal.angles[0];
    if (!currentAngle) return;

    const lockedFacts = activeProposal.proofMatches.flatMap(
      (p) => p.lockedFacts
    );

    setIsRefining(true);
    setGenerateError(null);
    try {
      const res = await fetch(`/api/proposals/${activeProposal.id}/refine`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          angleIndex,
          mode,
          currentBody: currentAngle.body,
          lockedFacts,
          secretKeyword: activeProposal.analysis.secretKeyword,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as
        | {
            proposal?: ProposalRecord;
            angle?: ProposalAngle;
            body?: string;
            hookPreview?: string;
            lint?: LintReport;
            error?: string;
          }
        | ProposalRecord;

      if (!res.ok) {
        throw new Error(
          ("error" in data && data.error) ||
            `Refinement failed (${res.status})`
        );
      }

      if ("angles" in data) {
        persistProposals((prev) =>
          prev.map((p) => (p.id === activeProposal.id ? data : p))
        );
      } else if (data.proposal) {
        persistProposals((prev) =>
          prev.map((p) => (p.id === activeProposal.id ? data.proposal! : p))
        );
      } else {
        const updatedAngle: ProposalAngle = data.angle
          ? data.angle
          : {
              ...currentAngle,
              body: data.body ?? currentAngle.body,
              hookPreview:
                data.hookPreview ??
                (data.body ?? currentAngle.body).slice(0, 140),
              lint: data.lint ?? currentAngle.lint,
            };

        persistProposals((prev) =>
          prev.map((p) =>
            p.id === activeProposal.id
              ? {
                  ...p,
                  updatedAt: new Date().toISOString(),
                  angles: p.angles.map((a, idx) =>
                    idx === angleIndex ? updatedAngle : a
                  ),
                }
              : p
          )
        );
      }
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : "Refinement failed."
      );
    } finally {
      setIsRefining(false);
    }
  };

  const handleSelectAngle = (index: number) => {
    if (!activeProposal) return;
    persistProposals((prev) =>
      prev.map((p) =>
        p.id === activeProposal.id ? { ...p, activeAngleIndex: index } : p
      )
    );
    void fetch(`/api/proposals/${activeProposal.id}/outcome`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        outcomeStatus: activeProposal.outcomeStatus,
        activeAngleIndex: index,
      }),
    }).catch(() => undefined);
  };

  const handleEditBody = (angleIndex: number, nextBody: string) => {
    if (!activeProposal) return;
    const words = nextBody.trim() ? nextBody.trim().split(/\s+/).length : 0;
    persistProposals((prev) =>
      prev.map((p) => {
        if (p.id !== activeProposal.id) return p;
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          angles: p.angles.map((angle, idx) =>
            idx === angleIndex
              ? {
                  ...angle,
                  body: nextBody,
                  hookPreview: nextBody.slice(0, 140),
                  lint: {
                    ...angle.lint,
                    wordCount: words,
                  },
                }
              : angle
          ),
        };
      })
    );
  };

  const handleUpdateOutcome = async (id: string, status: OutcomeStatus) => {
    const target = proposals.find((p) => p.id === id);
    persistProposals((prev) =>
      prev.map((p) =>
        p.id === id
          ? { ...p, outcomeStatus: status, updatedAt: new Date().toISOString() }
          : p
      )
    );
    try {
      await fetch(`/api/proposals/${id}/outcome`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcomeStatus: status,
          activeAngleIndex: target?.activeAngleIndex,
        }),
      });
    } catch {
      // Optimistic update remains in local state
    }
  };

  const handleOpenProposal = (item: ProposalRecord) => {
    setActiveProposalId(item.id);
    setActiveTab("generate");
  };

  const showMobileStickyBar = activeTab === "generate" && Boolean(activeProposal);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#141413]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E3DC] bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-3.5 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Identity & Live Profile Badge */}
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F766E] font-mono text-sm font-bold text-white">
                E
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-sm font-bold tracking-tight text-[#141413] sm:text-base">
                    Ebenezer O.
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#99F6E4] bg-[#F0FDFA] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E]">
                    <ShieldCheckIcon className="h-3 w-3" />
                    Top Rated · 100% JSS
                  </span>
                </div>
                <p className="hidden text-xs text-[#575652] sm:block">
                  Klaviyo &amp; Lifecycle Retention Proposal Engine
                </p>
              </div>
            </div>

            {/* Sync Status & Auth */}
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  isDemoMode
                    ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]"
                    : "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isDemoMode ? "bg-[#B45309]" : "bg-[#0F766E]"
                  }`}
                />
                {isDemoMode ? "Demo Mode" : "Cloud Sync"}
              </Link>
            </div>
          </div>

          {/* 3-Tab Switcher */}
          <nav
            aria-label="Workspace Sections"
            className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-[#E5E3DC] bg-white p-1 sm:inline-grid sm:w-auto"
          >
            {(
              [
                ["generate", "Generate"],
                ["tracker", `Tracker (${proposals.length})`],
                ["vault", "Proof Vault"],
              ] as Array<[ActiveTab, string]>
            ).map(([tab, label]) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 ${
                    isActive
                      ? "bg-[#141413] text-white"
                      : "text-[#575652] hover:bg-[#FAF9F6] hover:text-[#141413]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`mx-auto max-w-6xl px-3.5 pt-5 sm:px-6 sm:pt-6 ${
          showMobileStickyBar ? "pb-36 md:pb-10" : "pb-10"
        }`}
      >
        {activeTab === "generate" && (
          <GenerateView
            proposal={activeProposal}
            isGenerating={isGenerating}
            isRefining={isRefining}
            error={generateError}
            onGenerate={handleGenerate}
            onRefine={handleRefine}
            onSelectAngle={handleSelectAngle}
            onEditBody={handleEditBody}
            onUpdateOutcome={handleUpdateOutcome}
          />
        )}

        {activeTab === "tracker" && (
          <TrackerView
            proposals={proposals}
            isLoading={loadingProposals}
            onUpdateOutcome={handleUpdateOutcome}
            onOpenProposal={handleOpenProposal}
          />
        )}

        {activeTab === "vault" && (
          <ProofVaultView
            knowledge={knowledge}
            isLoading={loadingKnowledge}
            error={knowledgeError}
          />
        )}
      </main>
    </div>
  );
}
