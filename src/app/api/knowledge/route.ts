import { NextResponse } from "next/server";
import { getKnowledgeBase } from "@/lib/knowledge";

export async function GET(): Promise<NextResponse> {
  try {
    const knowledge = getKnowledgeBase();
    return NextResponse.json({ knowledge }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load knowledge base.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
