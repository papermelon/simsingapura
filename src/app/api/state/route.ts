import { NextResponse } from "next/server";
import { getState } from "@/lib/server/repository";

export async function GET() {
  try {
    return NextResponse.json(await getState());
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load state." },
      { status: 500 }
    );
  }
}
