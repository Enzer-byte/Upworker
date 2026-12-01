import { randomUUID } from "node:crypto";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type {
  JobAnalysis,
  LintReport,
  LoomScript,
  OutcomeStatus,
  ProofMatch,
  ProposalAngle,
  ProposalRecord,
  RefinementMode,
} from "@/lib/types";

interface ProposalRow {
  id: string;
  user_id: string;
  job_title: string;
  job_url: string | null;
  raw_job_text: string;
  screening_questions_input: string | null;
  job_analysis: JobAnalysis;
  proof_matches: ProofMatch[];
  angles: ProposalAngle[];
  loom_script: LoomScript | null;
  active_angle_index: number;
  outcome_status: OutcomeStatus;
  outcome_notes: string | null;
  connects_spent: number | null;
  is_boosted: boolean;
  is_demo_mode: boolean;
  created_at: string;
  updated_at: string;
}

const DEFAULT_LOOM_SCRIPT: LoomScript = {
  hook: "",
  leak: "",
  proof: "",
  cta: "",
  estimatedSeconds: 60,
};

interface DemoStoreState {
  proposals: Map<string, ProposalRecord>;
  revisions: Array<{
    id: string;
    proposalId: string;
    angleIndex: number;
    mode: RefinementMode | "manual" | "auto_repair";
    previousBody: string;
    revisedBody: string;
    lintReport: LintReport;
    createdAt: string;
  }>;
}

const globalForStore = globalThis as typeof globalThis & {
  __upwokerDemoStore?: DemoStoreState;
};

function getDemoStore(): DemoStoreState {
  if (!globalForStore.__upwokerDemoStore) {
    globalForStore.__upwokerDemoStore = {
      proposals: new Map<string, ProposalRecord>(),
      revisions: [],
    };
  }
  return globalForStore.__upwokerDemoStore;
}

function mapRowToRecord(row: ProposalRow): ProposalRecord {
  return {
    id: row.id,
    jobTitle: row.job_title,
    jobUrl: row.job_url,
    rawJobText: row.raw_job_text,
    screeningQuestionsInput: row.screening_questions_input,
    analysis: row.job_analysis,
    proofMatches: row.proof_matches,
    angles: row.angles,
    loomScript:
      row.loom_script && typeof row.loom_script.hook === "string"
        ? row.loom_script
        : DEFAULT_LOOM_SCRIPT,
    activeAngleIndex: row.active_angle_index,
    outcomeStatus: row.outcome_status,
    outcomeNotes: row.outcome_notes,
    connectsSpent: row.connects_spent ?? null,
    isBoosted: row.is_boosted ?? false,
    isDemoMode: row.is_demo_mode,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type NewProposalPayload = Omit<
  ProposalRecord,
  "id" | "outcomeStatus" | "outcomeNotes" | "createdAt" | "updatedAt"
> & {
  outcomeStatus?: OutcomeStatus;
  outcomeNotes?: string | null;
};

async function getAuthenticatedContext() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return null;
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }
  return { supabase, userId: user.id };
}

export async function listProposals(): Promise<ProposalRecord[]> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    const store = getDemoStore();
    return Array.from(store.proposals.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
  }

  const { data, error } = await ctx.supabase
    .from("proposals")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to list proposals: ${error.message}`);
  }

  return (data as ProposalRow[]).map(mapRowToRecord);
}

export async function getProposalById(id: string): Promise<ProposalRecord | null> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return getDemoStore().proposals.get(id) ?? null;
  }

  const { data, error } = await ctx.supabase
    .from("proposals")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch proposal: ${error.message}`);
  }

  return data ? mapRowToRecord(data as ProposalRow) : null;
}

export async function createProposal(
  payload: NewProposalPayload,
): Promise<ProposalRecord> {
  const now = new Date().toISOString();
  const ctx = await getAuthenticatedContext();

  if (!ctx) {
    const record: ProposalRecord = {
      id: randomUUID(),
      jobTitle: payload.jobTitle,
      jobUrl: payload.jobUrl,
      rawJobText: payload.rawJobText,
      screeningQuestionsInput: payload.screeningQuestionsInput,
      analysis: payload.analysis,
      proofMatches: payload.proofMatches,
      angles: payload.angles,
      loomScript: payload.loomScript,
      activeAngleIndex: payload.activeAngleIndex,
      outcomeStatus: payload.outcomeStatus ?? "draft",
      outcomeNotes: payload.outcomeNotes ?? null,
      connectsSpent: payload.connectsSpent ?? null,
      isBoosted: payload.isBoosted ?? false,
      isDemoMode: payload.isDemoMode,
      createdAt: now,
      updatedAt: now,
    };
    getDemoStore().proposals.set(record.id, record);
    return record;
  }

  const { data, error } = await ctx.supabase
    .from("proposals")
    .insert({
      user_id: ctx.userId,
      job_title: payload.jobTitle,
      job_url: payload.jobUrl,
      raw_job_text: payload.rawJobText,
      screening_questions_input: payload.screeningQuestionsInput,
      job_analysis: payload.analysis,
      proof_matches: payload.proofMatches,
      angles: payload.angles,
      loom_script: payload.loomScript,
      active_angle_index: payload.activeAngleIndex,
      outcome_status: payload.outcomeStatus ?? "draft",
      outcome_notes: payload.outcomeNotes ?? null,
      connects_spent: payload.connectsSpent ?? null,
      is_boosted: payload.isBoosted ?? false,
      is_demo_mode: payload.isDemoMode,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(`Failed to create proposal: ${error.message}`);
  }

  return mapRowToRecord(data as ProposalRow);
}

export async function updateProposalOutcome(
  id: string,
  outcomeStatus: OutcomeStatus,
  outcomeNotes?: string | null,
  activeAngleIndex?: number,
  connectsSpent?: number | null,
  isBoosted?: boolean,
): Promise<ProposalRecord | null> {
  const ctx = await getAuthenticatedContext();
  const now = new Date().toISOString();

  if (!ctx) {
    const store = getDemoStore();
    const existing = store.proposals.get(id);
    if (!existing) {
      return null;
    }
    const updated: ProposalRecord = {
      ...existing,
      outcomeStatus,
      outcomeNotes: outcomeNotes !== undefined ? outcomeNotes : existing.outcomeNotes,
      activeAngleIndex:
        activeAngleIndex !== undefined ? activeAngleIndex : existing.activeAngleIndex,
      connectsSpent: connectsSpent !== undefined ? connectsSpent : existing.connectsSpent,
      isBoosted: isBoosted !== undefined ? isBoosted : existing.isBoosted,
      updatedAt: now,
    };
    store.proposals.set(id, updated);
    return updated;
  }

  const updateFields: Record<string, unknown> = {
    outcome_status: outcomeStatus,
  };
  if (outcomeNotes !== undefined) {
    updateFields.outcome_notes = outcomeNotes;
  }
  if (activeAngleIndex !== undefined) {
    updateFields.active_angle_index = activeAngleIndex;
  }
  if (connectsSpent !== undefined) {
    updateFields.connects_spent = connectsSpent;
  }
  if (isBoosted !== undefined) {
    updateFields.is_boosted = isBoosted;
  }

  const { data, error } = await ctx.supabase
    .from("proposals")
    .update(updateFields)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to update proposal outcome: ${error.message}`);
  }

  return data ? mapRowToRecord(data as ProposalRow) : null;
}

export async function saveProposalRevision(params: {
  proposalId: string;
  angleIndex: number;
  mode: RefinementMode | "manual" | "auto_repair";
  previousBody: string;
  revisedBody: string;
  lintReport: LintReport;
}): Promise<ProposalRecord | null> {
  const ctx = await getAuthenticatedContext();
  const now = new Date().toISOString();

  const existing = await getProposalById(params.proposalId);
  if (!existing) {
    return null;
  }

  const updatedAngles = existing.angles.map((angle, idx) =>
    idx === params.angleIndex
      ? {
          ...angle,
          body: params.revisedBody,
          hookPreview:
            params.revisedBody
              .split(/\r?\n/)
              .map((l) => l.trim())
              .find((l) => l.length > 0 && l !== existing.analysis.secretKeyword)
              ?.slice(0, 120) ?? angle.hookPreview,
          lint: params.lintReport,
        }
      : angle,
  );

  if (!ctx) {
    const store = getDemoStore();
    const updated: ProposalRecord = {
      ...existing,
      angles: updatedAngles,
      activeAngleIndex: params.angleIndex,
      updatedAt: now,
    };
    store.proposals.set(params.proposalId, updated);
    store.revisions.push({
      id: randomUUID(),
      proposalId: params.proposalId,
      angleIndex: params.angleIndex,
      mode: params.mode,
      previousBody: params.previousBody,
      revisedBody: params.revisedBody,
      lintReport: params.lintReport,
      createdAt: now,
    });
    return updated;
  }

  const { error: revError } = await ctx.supabase
    .from("proposal_revisions")
    .insert({
      proposal_id: params.proposalId,
      user_id: ctx.userId,
      angle_index: params.angleIndex,
      mode: params.mode,
      previous_body: params.previousBody,
      revised_body: params.revisedBody,
      lint_report: params.lintReport,
    });

  if (revError) {
    throw new Error(`Failed to save proposal revision: ${revError.message}`);
  }

  const { data, error } = await ctx.supabase
    .from("proposals")
    .update({
      angles: updatedAngles,
      active_angle_index: params.angleIndex,
    })
    .eq("id", params.proposalId)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to update proposal angles: ${error.message}`);
  }

  return data ? mapRowToRecord(data as ProposalRow) : null;
}
