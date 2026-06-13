"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

interface ResourceAction {
  resource_id: string;
  name: string;
  address: string;
  phone: string;
  distance_note?: string;
  hours_today?: string;
  why_this_one?: string;
  score: number;
  caveat?: string;
  lat?: number;
  lng?: number;
}

interface PipelineResult {
  plain_summary: string;
  urgency_tier: string;
  primary_need: string;
  today_checklist: string[];
  this_week: string[];
  suggested_order: string[];
  resource_actions: ResourceAction[];
}

interface SessionResponse {
  result: PipelineResult;
  intake: {
    city: string;
    needs: string[];
    situation: string;
  };
}

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;

  const [data, setData] = useState<SessionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"today" | "resources" | "week">("today");

  useEffect(() => {
    let attempts = 0;
    const poll = async () => {
      try {
        const res = await fetch(`/api/results/${sessionId}`);
        if (res.status === 200) {
          const json = await res.json();
          setData(json);
          setLoading(false);
          return;
        }
        if (res.status === 202 && attempts < 40) {
          attempts++;
          setTimeout(poll, 1000);
        } else {
          setError("Results took too long. Please try again.");
          setLoading(false);
        }
      } catch {
        setError("Network error. Please try again.");
        setLoading(false);
      }
    };
    poll();
  }, [sessionId]);

  function directionsUrl(r: ResourceAction) {
    if (r.lat && r.lng) {
      return `https://maps.google.com/?q=${r.lat},${r.lng}`;
    }
    return `https://maps.google.com/?q=${encodeURIComponent(r.address)}`;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7fafc] flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-full border-4 border-[#e0e3e5] border-t-[#1a365d] animate-spin mb-4" />
        <p className="text-[#43474e] text-[17px]">Loading your results…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#f7fafc] flex flex-col items-center justify-center px-4">
        <p className="text-[#ba1a1a] text-[17px] mb-4">{error || "No results found."}</p>
        <button
          onClick={() => router.push("/")}
          className="h-[56px] bg-[#1a365d] text-white font-bold text-[17px] px-8 rounded"
        >
          Start Over
        </button>
      </div>
    );
  }

  const { result, intake } = data;
  const isCrisis = result.urgency_tier === "crisis";

  return (
    <div className="min-h-screen bg-[#f7fafc]">
      {/* Header */}
      <header className="bg-[#1a365d] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[#e6c446] text-2xl">⌂</span>
          <span className="text-white font-bold text-xl tracking-tight">ShelterNav</span>
        </div>
        <button
          onClick={() => router.push("/")}
          className="text-white/80 text-[14px] font-semibold"
        >
          New Search
        </button>
      </header>

      {/* Crisis bar */}
      {isCrisis && (
        <div className="bg-[#ba1a1a] px-4 py-4">
          <p className="text-white font-bold text-[17px] mb-1">
            Urgent help available now
          </p>
          <div className="flex gap-3">
            <a
              href="tel:988"
              className="flex-1 h-[52px] bg-white text-[#ba1a1a] font-bold text-[16px] rounded flex items-center justify-center gap-2"
            >
              📞 Call 988 — Crisis Line
            </a>
            <a
              href="tel:211"
              className="flex-1 h-[52px] bg-white text-[#ba1a1a] font-bold text-[16px] rounded flex items-center justify-center gap-2"
            >
              📞 Call 211
            </a>
          </div>
        </div>
      )}

      <main className="max-w-[480px] mx-auto px-4 pt-6 pb-32">
        {/* Summary */}
        <div className="bg-white border border-[#e2e8f0] rounded-lg p-5 mb-6">
          <p className="text-[14px] font-semibold text-[#74777f] mb-1 uppercase tracking-wide">
            For {intake.city}
          </p>
          <p className="text-[17px] text-[#181c1e] leading-[26px]">{result.plain_summary}</p>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#e2e8f0] mb-6">
          {(["today", "resources", "week"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 h-[48px] text-[15px] font-semibold transition-colors border-b-2 ${
                activeTab === tab
                  ? "text-[#1a365d] border-[#1a365d]"
                  : "text-[#74777f] border-transparent"
              }`}
            >
              {tab === "today" ? "Today" : tab === "resources" ? "Resources" : "This Week"}
            </button>
          ))}
        </div>

        {/* Today tab */}
        {activeTab === "today" && (
          <div>
            <h2 className="text-[20px] font-bold text-[#1a365d] mb-4">Do these today</h2>
            {(result.today_checklist ?? []).length === 0 ? (
              <p className="text-[#74777f] text-[16px]">No checklist items.</p>
            ) : (
              <div className="space-y-3">
                {(result.today_checklist ?? []).map((item, i) => (
                  <div
                    key={i}
                    className="bg-white border border-[#e2e8f0] rounded-lg px-4 py-4 flex items-start gap-3"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#1a365d] text-white text-[13px] font-bold flex-shrink-0 flex items-center justify-center mt-0.5">
                      {i + 1}
                    </span>
                    <p className="text-[17px] text-[#181c1e] leading-[25px]">{item}</p>
                  </div>
                ))}
              </div>
            )}

            {(result.suggested_order ?? []).length > 0 && (
              <div className="mt-6">
                <h3 className="text-[18px] font-bold text-[#1a365d] mb-3">Suggested order</h3>
                <ol className="space-y-1.5">
                  {(result.suggested_order ?? []).map((item, i) => (
                    <li key={i} className="text-[16px] text-[#43474e] flex gap-2">
                      <span className="text-[#1a365d] font-bold">{i + 1}.</span>
                      {item}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}

        {/* Resources tab */}
        {activeTab === "resources" && (
          <div>
            <h2 className="text-[20px] font-bold text-[#1a365d] mb-4">
              {(result.resource_actions ?? []).length} resources near you
            </h2>
            <div className="space-y-4">
              {(result.resource_actions ?? []).map((r) => (
                <div
                  key={r.resource_id}
                  className="bg-white border border-[#e2e8f0] rounded-lg overflow-hidden"
                >
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-[18px] font-bold text-[#1a365d] leading-tight">{r.name}</h3>
                      {r.score >= 80 && (
                        <span className="text-[12px] font-bold text-white bg-[#2f855a] px-2 py-0.5 rounded flex-shrink-0">
                          Best Match
                        </span>
                      )}
                    </div>
                    <p className="text-[15px] text-[#43474e] mb-1">{r.address}</p>
                    {r.hours_today && (
                      <p className="text-[14px] text-[#2f855a] font-semibold mb-1">
                        🕐 {r.hours_today}
                      </p>
                    )}
                    {r.distance_note && (
                      <p className="text-[14px] text-[#43474e] mb-2">📍 {r.distance_note}</p>
                    )}
                    {r.why_this_one && (
                      <p className="text-[15px] text-[#181c1e] leading-[22px] mt-2 italic">
                        "{r.why_this_one}"
                      </p>
                    )}
                    {r.caveat && (
                      <p className="text-[14px] text-[#715c00] bg-[#ffe17c]/30 rounded px-3 py-2 mt-2">
                        ⚠ {r.caveat}
                      </p>
                    )}
                  </div>
                  <div className="flex border-t border-[#e2e8f0]">
                    <a
                      href={directionsUrl(r)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 h-[52px] flex items-center justify-center gap-2 text-[15px] font-semibold text-[#1a365d] border-r border-[#e2e8f0]"
                    >
                      🗺 Get Directions
                    </a>
                    <a
                      href={`tel:${r.phone.replace(/\D/g, "")}`}
                      className="flex-1 h-[52px] flex items-center justify-center gap-2 text-[15px] font-bold bg-[#e6c446] text-black"
                    >
                      📞 Call Shelter
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* This Week tab */}
        {activeTab === "week" && (
          <div>
            <h2 className="text-[20px] font-bold text-[#1a365d] mb-4">This week</h2>
            {(result.this_week ?? []).length === 0 ? (
              <p className="text-[#74777f] text-[16px]">No weekly items.</p>
            ) : (
              <div className="space-y-3">
                {(result.this_week ?? []).map((item, i) => (
                  <div
                    key={i}
                    className="bg-white border border-[#e2e8f0] rounded-lg px-4 py-4 flex items-start gap-3"
                  >
                    <span className="text-[#e6c446] text-xl flex-shrink-0 mt-0.5">◆</span>
                    <p className="text-[17px] text-[#181c1e] leading-[25px]">{item}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-10 text-center">
          <button
            onClick={() => router.push("/")}
            className="text-[15px] font-semibold text-[#1a365d] underline"
          >
            Search for different resources
          </button>
        </div>
      </main>

      {/* Fixed emergency bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#e2e8f0] px-4 py-3 flex items-center justify-between">
        <div className="flex gap-3">
          <a href="tel:988" className="text-[14px] font-semibold text-[#ba1a1a]">
            📞 988
          </a>
          <a href="tel:211" className="text-[14px] font-semibold text-[#1a365d]">
            📞 211
          </a>
        </div>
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
