"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";

const STAGES = [
  { key: "stage1", label: "Understanding your situation" },
  { key: "stage2", label: "Searching local resources" },
  { key: "stage3", label: "Ranking best matches" },
  { key: "stage4", label: "Building your action plan" },
];

type StageStatus = "pending" | "active" | "done" | "error";

export default function ProcessingPage() {
  const router = useRouter();
  const params = useParams();
  const sessionId = params.sessionId as string;

  const [stageMap, setStageMap] = useState<Record<string, StageStatus>>({
    stage1: "pending",
    stage2: "pending",
    stage3: "pending",
    stage4: "pending",
  });
  const [overall, setOverall] = useState<"running" | "done" | "error">("running");
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const es = new EventSource(`/api/pipeline/${sessionId}`);
    esRef.current = es;

    es.onmessage = (e) => {
      const msg = JSON.parse(e.data);

      if (msg.type === "stage") {
        setStageMap((prev) => ({ ...prev, [msg.stage]: msg.status }));
      }

      if (msg.type === "complete") {
        setStageMap({ stage1: "done", stage2: "done", stage3: "done", stage4: "done" });
        setOverall("done");
        es.close();
        setTimeout(() => router.push(`/results/${sessionId}`), 600);
      }

      if (msg.type === "error") {
        setOverall("error");
        es.close();
      }
    };

    es.onerror = () => {
      setOverall("error");
      es.close();
    };

    return () => es.close();
  }, [sessionId, router]);

  const doneCount = Object.values(stageMap).filter((s) => s === "done").length;
  const progress = (doneCount / STAGES.length) * 100;

  return (
    <div className="min-h-screen bg-[#f7fafc]">
      {/* Header */}
      <header className="bg-[#1a365d] px-4 py-3 flex items-center gap-2">
        <span className="text-[#e6c446] text-2xl">⌂</span>
        <span className="text-white font-bold text-xl tracking-tight">ShelterNav</span>
      </header>

      <main className="max-w-[480px] mx-auto px-4 pt-12 pb-32">
        <div className="text-center mb-10">
          {overall === "error" ? (
            <>
              <div className="text-5xl mb-4">⚠</div>
              <h1 className="text-[24px] font-bold text-[#ba1a1a] mb-2">Something went wrong</h1>
              <p className="text-[17px] text-[#43474e] mb-6">
                Our AI hit a snag. Please try again.
              </p>
              <button
                onClick={() => router.push("/")}
                className="h-[56px] bg-[#1a365d] text-white font-bold text-[17px] px-8 rounded"
              >
                Start Over
              </button>
            </>
          ) : (
            <>
              {/* Spinner */}
              <div className="flex items-center justify-center mb-6">
                <div
                  className={`w-16 h-16 rounded-full border-4 border-[#e0e3e5] border-t-[#1a365d] ${
                    overall === "done" ? "" : "animate-spin"
                  }`}
                />
              </div>
              <h1 className="text-[24px] font-bold text-[#1a365d] mb-2">
                {overall === "done" ? "Done! Loading your results…" : "Finding the best resources for you"}
              </h1>
              <p className="text-[17px] text-[#43474e]">
                This usually takes 10–20 seconds. Please wait.
              </p>
            </>
          )}
        </div>

        {overall !== "error" && (
          <div className="bg-white border border-[#e2e8f0] rounded-lg p-6">
            {/* Overall progress bar */}
            <div className="h-2 bg-[#e0e3e5] rounded-full mb-6">
              <div
                className="h-2 bg-[#1a365d] rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="space-y-4">
              {STAGES.map((stage, i) => {
                const status = stageMap[stage.key];
                return (
                  <div key={stage.key} className="flex items-center gap-4">
                    {/* Status icon */}
                    <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center">
                      {status === "done" && (
                        <span className="text-[#2f855a] text-xl font-bold">✓</span>
                      )}
                      {status === "active" && (
                        <div className="w-5 h-5 rounded-full border-2 border-[#e0e3e5] border-t-[#1a365d] animate-spin" />
                      )}
                      {status === "pending" && (
                        <span className="w-5 h-5 rounded-full border-2 border-[#c4c6cf] flex items-center justify-center text-[12px] font-bold text-[#74777f]">
                          {i + 1}
                        </span>
                      )}
                      {status === "error" && (
                        <span className="text-[#ba1a1a] text-xl">✗</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <p
                        className={`text-[17px] leading-snug ${
                          status === "done"
                            ? "text-[#43474e] line-through decoration-[#74777f]"
                            : status === "active"
                            ? "text-[#1a365d] font-bold"
                            : "text-[#74777f]"
                        }`}
                      >
                        {stage.label}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <p className="mt-8 text-center text-[15px] text-[#74777f]">
          Your information is never stored or shared.
        </p>
      </main>

      {/* Fixed emergency bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#e2e8f0] px-4 py-3 flex items-center justify-end">
        <a
          href="tel:988"
          className="h-[52px] bg-[#e6c446] text-black font-bold text-[15px] px-5 rounded flex items-center gap-2"
        >
          ✱ Crisis: Call 988
        </a>
      </div>
    </div>
  );
}
