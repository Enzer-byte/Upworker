export type OutcomeStatus =
  | "draft"
  | "sent"
  | "viewed"
  | "interview"
  | "hired"
  | "archived";

export type ConnectsVerdict = "bid" | "cautious" | "skip";

export type RefinementMode = "shorter" | "more_technical" | "stronger_hook";

export type WritingPreset = "email_marketing" | "professional_technical";

export type TrapSeverity = "info" | "warning" | "critical";

export interface PromptTrapAlert {
  kind: "secret_keyword" | "prompt_injection" | "red_flag";
  severity: TrapSeverity;
  detectedText: string;
  instruction: string;
}

export interface JobAnalysis {
  jobTitle: string;
  clientVertical: string;
  detectedEsps: string[];
  coreBottlenecks: string[];
  fitScore: number;
  connectsVerdict: ConnectsVerdict;
  verdictReason: string;
  recommendedPreset: WritingPreset;
  secretKeyword: string | null;
  loomRequested: boolean;
  screeningQuestions: string[];
  trapAlerts: PromptTrapAlert[];
}

export interface LoomScript {
  hook: string;
  leak: string;
  proof: string;
  cta: string;
  estimatedSeconds: number;
}

export interface ProofMatch {
  id: string;
  title: string;
  clientOrBrand: string;
  esp: string;
  lockedFacts: string[];
  whyItMatches: string;
  artifactName: string | null;
}

export interface LintIssue {
  gate:
    | "fact_check"
    | "banned_scan"
    | "readability_rhythm"
    | "secret_keyword"
    | "tos_safety"
    | "length";
  severity: "error" | "warning";
  message: string;
  snippet?: string;
}

export interface LintReport {
  passed: boolean;
  wordCount: number;
  rhythmScore: number;
  sentenceCount: number;
  minSentenceWords: number;
  maxSentenceWords: number;
  monotoneRunDetected: boolean;
  lockedFactsPreserved: number;
  lockedFactsTotal: number;
  bannedMatches: string[];
  issues: LintIssue[];
}

export interface ScreeningAnswer {
  question: string;
  answer: string;
}

export interface ProposalAngle {
  id: string;
  label: "Diagnosis-First" | "Proof-Led" | "Audit / Loom Hook";
  preset: WritingPreset;
  hookPreview: string;
  body: string;
  screeningAnswers: ScreeningAnswer[];
  lint: LintReport;
}

export interface ProposalRecord {
  id: string;
  jobTitle: string;
  jobUrl: string | null;
  rawJobText: string;
  screeningQuestionsInput: string | null;
  analysis: JobAnalysis;
  proofMatches: ProofMatch[];
  angles: ProposalAngle[];
  loomScript: LoomScript;
  activeAngleIndex: number;
  outcomeStatus: OutcomeStatus;
  outcomeNotes: string | null;
  connectsSpent: number | null;
  isBoosted: boolean;
  isDemoMode: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GenerateProposalRequest {
  rawJobText: string;
  jobUrl?: string;
  screeningQuestions?: string;
}

export interface RefineProposalRequest {
  angleIndex: number;
  mode: RefinementMode;
  currentBody: string;
  lockedFacts: string[];
  secretKeyword: string | null;
}

export type ReplyTone =
  | "technical_deep_dive"
  | "concise_executive"
  | "audit_followup"
  | "answer_and_pivot"
  | "three_day_followup";

export interface GenerateReplyRequest {
  clientMessage: string;
  jobContext?: string;
  tone: ReplyTone;
}

export interface GeneratedReply {
  body: string;
  tone: ReplyTone;
  matchedProof: ProofMatch[];
  lint: LintReport;
  isDemoMode: boolean;
}

export interface KnowledgeCaseStudy {
  id: string;
  title: string;
  client?: string;
  esp?: string;
  metrics: string[];
  actions?: string[];
  portfolio_url?: string;
  attachment_filename?: string;
  dates?: string;
  contract_amount?: string;
}

export interface KnowledgeTestimonial {
  rating: number;
  job_title: string;
  dates: string;
  amount: string;
  endorsements: string[];
  quote: string;
}

export interface KnowledgeBase {
  source: string;
  extracted_date: string;
  freelancer: {
    name: string;
    account_name: string;
    profile_url: string;
    headline: string;
    hourly_rate: string;
    job_success: string;
    badge: string;
    total_earnings: string;
    total_jobs: number;
    completed_jobs: number;
    in_progress_jobs: number;
    connects: number;
    availability: string;
    avg_response_time: string;
  };
  certifications: Array<{
    name: string;
    provider: string;
    issued: string;
    expires: string;
    certification_id: string;
    credential_url: string;
  }>;
  case_studies: KnowledgeCaseStudy[];
  brand_experience: Array<{
    brand: string;
    region?: string;
    vertical: string;
    stack: string[];
    dates?: string;
    scope?: string[];
  }>;
  testimonials: KnowledgeTestimonial[];
  esps_and_capabilities: {
    esps_and_platforms: string[];
    flows: string[];
    deliverability: string[];
    segmentation: string[];
    design_and_conversion: string[];
  };
  core_workflow: string[];
  default_cta_3_things: {
    verbatim: string;
    items: string[];
  };
}
