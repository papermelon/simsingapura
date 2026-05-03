import { NextRequest, NextResponse } from "next/server";
import { seedDemoState } from "@/lib/server/repository";
import { assertSeedAllowed } from "@/lib/server/supabase";

export async function POST(request: NextRequest) {
  try {
    assertSeedAllowed(request.nextUrl.searchParams.get("secret"));
    return NextResponse.json(await seedDemoState());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to seed demo state." },
      { status: 500 }
    );
  }
}
