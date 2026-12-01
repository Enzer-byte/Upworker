import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { KnowledgeBase } from "@/lib/types";

const CaseStudySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  client: z.string().optional(),
  esp: z.string().optional(),
  metrics: z.array(z.string().min(1)),
  actions: z.array(z.string()).optional(),
  portfolio_url: z.string().optional(),
  attachment_filename: z.string().optional(),
  dates: z.string().optional(),
  contract_amount: z.string().optional(),
});

const TestimonialSchema = z.object({
  rating: z.number(),
  job_title: z.string().min(1),
  dates: z.string(),
  amount: z.string(),
  endorsements: z.array(z.string()),
  quote: z.string().min(1),
});

const KnowledgeBaseSchema = z.object({
  source: z.string(),
  extracted_date: z.string(),
  freelancer: z.object({
    name: z.string(),
    account_name: z.string(),
    profile_url: z.string(),
    headline: z.string(),
    hourly_rate: z.string(),
    job_success: z.string(),
    badge: z.string(),
    total_earnings: z.string(),
    total_jobs: z.number(),
    completed_jobs: z.number(),
    in_progress_jobs: z.number(),
    connects: z.number(),
    availability: z.string(),
    avg_response_time: z.string(),
  }),
  certifications: z.array(
    z.object({
      name: z.string(),
      provider: z.string(),
      issued: z.string(),
      expires: z.string(),
      certification_id: z.string(),
      credential_url: z.string(),
    }),
  ),
  case_studies: z.array(CaseStudySchema),
  brand_experience: z.array(
    z.object({
      brand: z.string(),
      region: z.string().optional(),
      vertical: z.string(),
      stack: z.array(z.string()),
      dates: z.string().optional(),
      scope: z.array(z.string()).optional(),
    }),
  ),
  testimonials: z.array(TestimonialSchema),
  esps_and_capabilities: z.object({
    esps_and_platforms: z.array(z.string()),
    flows: z.array(z.string()),
    deliverability: z.array(z.string()),
    segmentation: z.array(z.string()),
    design_and_conversion: z.array(z.string()),
  }),
  core_workflow: z.array(z.string()),
  default_cta_3_things: z.object({
    verbatim: z.string(),
    items: z.array(z.string()),
  }),
});

let cachedKnowledgeBase: KnowledgeBase | null = null;

export function getKnowledgeBase(): KnowledgeBase {
  if (cachedKnowledgeBase) {
    return cachedKnowledgeBase;
  }

  const localPath = path.join(process.cwd(), "research", "knowledge-base.local.json");
  const defaultPath = path.join(process.cwd(), "research", "knowledge-base.json");
  const filePath = !process.env.VITEST && fs.existsSync(localPath) ? localPath : defaultPath;
  const raw = fs.readFileSync(filePath, "utf-8");
  const parsedJson: unknown = JSON.parse(raw);
  const validated: KnowledgeBase = KnowledgeBaseSchema.parse(parsedJson);
  cachedKnowledgeBase = validated;
  return validated;
}

export function clearKnowledgeCache(): void {
  cachedKnowledgeBase = null;
}

export function getVerifiedCertIds(kb: KnowledgeBase): string[] {
  return kb.certifications.map((cert) => cert.certification_id);
}
