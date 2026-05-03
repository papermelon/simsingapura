import { NextRequest, NextResponse } from "next/server";
import { createPolicy } from "@/lib/server/repository";
import type { PolicyCreateInput } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as PolicyCreateInput;
    return NextResponse.json(await createPolicy(body));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create policy." },
      { status: 400 }
    );
  }
}
