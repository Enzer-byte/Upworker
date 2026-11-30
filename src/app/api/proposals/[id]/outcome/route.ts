import { NextResponse } from "next/server";
import { z } from "zod";
import { updateProposalOutcome } from "@/lib/supabase/store";

const OutcomePatchSchema = z.object({
  outcomeStatus: z.enum([
    "draft",
    "sent",
    "viewed",
    "interview",
    "hired",
    "archived",
  ]),
  outcomeNotes: z.string().max(2000).nullable().optional(),
  activeAngleIndex: z.number().int().min(0).max(2).optional(),
  connectsSpent: z.number().int().min(0).max(500).nullable().optional(),
  isBoosted: z.boolean().optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const parsed = OutcomePatchSchema.parse(body);

    const updated = await updateProposalOutcome(
      id,
      parsed.outcomeStatus,
      parsed.outcomeNotes,
      parsed.activeAngleIndex,
      parsed.connectsSpent,
      parsed.isBoosted,
    );

    if (!updated) {
      return NextResponse.json({ error: "Proposal not found." }, { status: 404 });
    }

    return NextResponse.json({ proposal: updated }, { status: 200 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid outcome update payload.", details: error.flatten() },
        { status: 400 },
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to update proposal outcome.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
