import { NextRequest } from "next/server";
import { getSession } from "@/lib/pipeline";

export async function GET(req: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      let attempts = 0;
      const maxAttempts = 60; // 30 seconds max

      const poll = setInterval(() => {
        attempts++;
        const session = getSession(sessionId);

        if (!session) {
          send({ type: "error", message: "Session not found" });
          clearInterval(poll);
          controller.close();
          return;
        }

        send({ type: "progress", stage: session.stage, status: session.status });

        if (session.status === "complete") {
          send({ type: "complete", sessionId });
          clearInterval(poll);
          controller.close();
          return;
        }

        if (session.status === "failed") {
          send({ type: "error", message: session.error || "Pipeline failed" });
          clearInterval(poll);
          controller.close();
          return;
        }

        if (attempts >= maxAttempts) {
          send({ type: "error", message: "Timeout — please try again" });
          clearInterval(poll);
          controller.close();
        }
      }, 500);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
