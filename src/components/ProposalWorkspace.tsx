"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type {
  KnowledgeBase,
  LintReport,
  ProposalAngle,
  ProposalRecord,
  RefinementMode,
} from "@/lib/types";
import {
  GenerateView,
  type OutcomeUpdateInput,
} from "@/components/GenerateView";
import { ReplyAssistantView } from "@/components/ReplyAssistantView";
import { TrackerView } from "@/components/TrackerView";
import { ProofVaultView } from "@/components/ProofVaultView";
import { ShieldCheckIcon } from "@/components/Icons";

type ActiveTab = "generate" | "reply" | "tracker" | "vault";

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
  const [selectedModel, setSelectedModel] = useState<string>("gemini-3-flash-preview");

  const activeProposal =
    proposals.find((p) => p.id === activeProposalId) ?? null;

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
                (data.body ?? currentAngle.body).slice(0, 160),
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
                  hookPreview: nextBody.slice(0, 160),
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

  const handleUpdateOutcome = async (id: string, update: OutcomeUpdateInput) => {
    const target = proposals.find((p) => p.id === id);
    const nextConnects =
      update.connectsSpent !== undefined
        ? update.connectsSpent
        : (target?.connectsSpent ?? null);
    const nextBoosted =
      update.isBoosted !== undefined
        ? update.isBoosted
        : (target?.isBoosted ?? false);

    persistProposals((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              outcomeStatus: update.outcomeStatus,
              connectsSpent: nextConnects,
              isBoosted: nextBoosted,
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
    try {
      await fetch(`/api/proposals/${id}/outcome`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outcomeStatus: update.outcomeStatus,
          activeAngleIndex: target?.activeAngleIndex,
          connectsSpent: nextConnects,
          isBoosted: nextBoosted,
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
    <div className="min-h-screen bg-[#F9F8F6] text-[#141413]">
      {/* Classic Editorial Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E3DC] bg-[#F9F8F6]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Wordmark & Live Profile Pill */}
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#1D4ED8]" />
                <span className="font-serif text-xl tracking-tight text-[#141413] sm:text-2xl">
                  Upworker
                </span>
              </div>

              <span className="hidden h-4 w-px bg-[#E5E3DC] sm:block" />

              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-[#E5E3DC] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#575652]">
                <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                <span className="truncate font-medium text-[#141413]">
                  {knowledge?.freelancer.name ?? "Freelancer"}
                </span>
                <span className="hidden text-[#8C8A82] sm:inline">
                  · {knowledge?.freelancer.badge ?? "Top Rated"} ·{" "}
                  {knowledge?.freelancer.job_success ?? "100% JSS"}
                </span>
              </span>
            </div>

            {/* Desktop Segmented Switcher + Model Picker + Sync Status */}
            <div className="flex items-center gap-2">
              <nav
                aria-label="Workspace Sections"
                className="hidden items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#F2F0EB] p-1 md:inline-flex"
              >
                {(
                  [
                    ["generate", "Studio"],
                    ["reply", "Reply"],
                    ["tracker", "Tracker"],
                    ["vault", "Proof Vault"],
                  ] as Array<[ActiveTab, string]>
                ).map(([tab, label]) => {
                  const isActive = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                        isActive
                          ? "border border-[#D4D1C8] bg-white text-[#141413] shadow-2xs"
                          : "border border-transparent text-[#575652] hover:text-[#141413]"
                      }`}
                    >
                      <span>{label}</span>
                      {tab === "tracker" && (
                        <span className="rounded bg-[#F2F0EB] px-1.5 py-0.5 font-mono text-[10px] text-[#575652] tabular-nums">
                          {proposals.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <label htmlFor="workspace-model-picker" className="sr-only">
                AI Model
              </label>
              <select
                id="workspace-model-picker"
                aria-label="AI Model"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="hidden min-h-[34px] rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#141413] transition-colors hover:border-[#D4D1C8] focus:border-[#1D4ED8] focus:outline-none sm:inline-block"
              >
                <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
                <option value="gemini-4-carbon">Gemini 4 Carbon</option>
                <option value="gemini-3-flash-preview">Gemini 3 Flash</option>
                <option value="gemini-flash-latest">Gemini Flash Latest</option>
                <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
              </select>

              <Link
                href="/login"
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  isDemoMode
                    ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:border-[#F59E0B]/50"
                    : "border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:border-[#0F766E]/40"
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

          {/* Mobile Segmented Switcher */}
          <nav
            aria-label="Workspace Sections Mobile"
            className="mt-2.5 grid grid-cols-4 gap-1 rounded-lg border border-[#E5E3DC] bg-[#F2F0EB] p-1 md:hidden"
          >
            {(
              [
                ["generate", "Studio"],
                ["reply", "Reply"],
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
                  className={`min-h-[36px] truncate rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? "border border-[#D4D1C8] bg-white text-[#141413] shadow-2xs"
                      : "border border-transparent text-[#575652] hover:text-[#141413]"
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
        className={`mx-auto max-w-[1440px] px-4 pt-5 sm:px-6 sm:pt-7 ${
          showMobileStickyBar ? "pb-44 md:pb-12" : "pb-12"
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

        {activeTab === "reply" && <ReplyAssistantView />}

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
