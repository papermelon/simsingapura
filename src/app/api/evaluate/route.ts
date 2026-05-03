import { NextRequest, NextResponse } from "next/server";
import { evaluatePolicy } from "@/lib/server/repository";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { policyId?: string };
    if (!body.policyId) {
      return NextResponse.json({ error: "policyId is required." }, { status: 400 });
    }
    return NextResponse.json(await evaluatePolicy(body.policyId));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to evaluate policy." },
      { status: 500 }
    );
  }
}
