import { NextResponse } from "next/server";
import { z } from "zod";
import { refineProposalAngle, RefineRequestSchema } from "@/lib/ai/pipeline";
import { getProposalById, saveProposalRevision } from "@/lib/supabase/store";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const parsed = RefineRequestSchema.parse(body);

    const existing = await getProposalById(id);
    if (!existing) {
      return NextResponse.json({ error: "Proposal not found." }, { status: 404 });
    }

    const result = await refineProposalAngle(parsed);
    const updated = await saveProposalRevision({
      proposalId: id,
      angleIndex: parsed.angleIndex,
      mode: parsed.mode,
      previousBody: parsed.currentBody,
      revisedBody: result.body,
      lintReport: result.lint,
    });

    return NextResponse.json(
      {
        body: result.body,
        lint: result.lint,
        isDemoMode: result.isDemoMode,
        proposal: updated,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid refinement payload.", details: error.flatten() },
        { status: 400 },
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to refine proposal.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
