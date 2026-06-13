import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/pipeline";

export async function GET(req: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const session = getSession(sessionId);

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (session.status !== "complete") {
    return NextResponse.json({ error: "Not ready", status: session.status }, { status: 202 });
  }

  return NextResponse.json({ result: session.result, intake: session.intake });
}
