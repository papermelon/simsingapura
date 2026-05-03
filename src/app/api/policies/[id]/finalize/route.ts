import { NextResponse } from "next/server";
import { finalizePolicy } from "@/lib/server/repository";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const params = await Promise.resolve(context.params);
    const body = (await request.json().catch(() => ({}))) as { fast?: boolean };
    return NextResponse.json(await finalizePolicy(params.id, { fast: body.fast === true }));
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to finalize policy." },
      { status: 500 }
    );
  }
}
