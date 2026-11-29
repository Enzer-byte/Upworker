import { NextResponse } from "next/server";
import { z } from "zod";
import { generateProposalPipeline, GenerateRequestSchema } from "@/lib/ai/pipeline";
import { createProposal, listProposals } from "@/lib/supabase/store";

export async function GET(): Promise<NextResponse> {
  try {
    const proposals = await listProposals();
    return NextResponse.json({ proposals }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list proposals.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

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
        { error: "Invalid request payload.", details: error.flatten() },
        { status: 400 },
      );
    }
    const message = error instanceof Error ? error.message : "Failed to create proposal.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
