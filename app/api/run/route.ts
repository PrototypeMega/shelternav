import { NextRequest, NextResponse } from "next/server";
import { createSession, runPipeline } from "@/lib/pipeline";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { city, zip, needs, situation, demographics, has } = body;

  if (!city && !zip) {
    return NextResponse.json({ error: "City or zip required" }, { status: 400 });
  }
  if (!needs || needs.length === 0) {
    return NextResponse.json({ error: "Select at least one need" }, { status: 400 });
  }

  const sessionId = createSession({ city: city || zip, needs, situation, demographics: demographics || [], has: has || [] });

  // Run pipeline in background (don't await)
  runPipeline(sessionId);

  return NextResponse.json({ sessionId });
}
