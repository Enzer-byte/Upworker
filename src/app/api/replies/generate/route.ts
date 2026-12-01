import { NextResponse } from "next/server";
import { z } from "zod";
import { generateClientReply, GenerateReplyRequestSchema } from "@/lib/ai/pipeline";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();
    const parsed = GenerateReplyRequestSchema.parse(body);
    const reply = await generateClientReply(parsed);
    return NextResponse.json({ reply }, { status: 200 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid reply generation request.", details: error.flatten() },
        { status: 400 },
      );
    }
    const message =
      error instanceof Error ? error.message : "Failed to generate client reply.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
