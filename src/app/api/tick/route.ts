import { NextResponse } from "next/server";
import { runBackgroundTick } from "@/lib/server/repository";

export async function POST() {
  try {
    return NextResponse.json(await runBackgroundTick());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to run tick." },
      { status: 500 }
    );
  }
}
