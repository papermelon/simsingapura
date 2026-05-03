import { NextRequest, NextResponse } from "next/server";
import { castVote } from "@/lib/server/repository";
import type { VoteType } from "@/lib/types";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const params = await Promise.resolve(context.params);
    const body = (await request.json()) as { sessionId?: string; voteType?: VoteType };
    return NextResponse.json(await castVote(params.id, body.sessionId ?? "", body.voteType ?? "support"));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to cast vote." },
      { status: 400 }
    );
  }
}
