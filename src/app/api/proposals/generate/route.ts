import { NextResponse } from "next/server";
import { z } from "zod";
import { generateProposalPipeline, GenerateRequestSchema } from "@/lib/ai/pipeline";
import { createProposal } from "@/lib/supabase/store";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();
    const parsed = GenerateRequestSchema.parse(body);
    const generated = await generateProposalPipeline(parsed);
    const saved = await createProposal(generated);
    return NextResponse.json({ proposal: saved }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid proposal generation request.", details: error.flatten() },
        { status: 400 },
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to generate proposal.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
