"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const NEEDS = [
  { id: "shelter", label: "A place to sleep tonight" },
  { id: "food", label: "Food / meals" },
  { id: "medical", label: "Medical care" },
  { id: "mental_health", label: "Mental health support" },
  { id: "recovery", label: "Substance recovery" },
  { id: "dv_safety", label: "Domestic violence / safety" },
  { id: "legal", label: "Legal help" },
  { id: "documents", label: "ID / documents" },
  { id: "phone_access", label: "Phone or internet access" },
  { id: "employment", label: "Job / income" },
  { id: "housing", label: "Long-term housing" },
];

const SITUATIONS = [
  { id: "outside", label: "Outside / no shelter tonight" },
  { id: "vehicle", label: "In a vehicle" },
  { id: "couch", label: "Couch-surfing / staying with others" },
  { id: "motel", label: "Motel / transitional housing" },
];

const DEMOGRAPHICS = [
  { id: "veteran", label: "Veteran or active military" },
  { id: "youth", label: "Under 25 years old" },
  { id: "families", label: "Have children with me" },
  { id: "dv_survivors", label: "Fleeing domestic violence" },
  { id: "reentry", label: "Recently released from jail/prison" },
  { id: "lgbtq", label: "LGBTQ+" },
  { id: "undocumented", label: "Undocumented / no legal status" },
  { id: "pregnant", label: "Pregnant" },
];

const HAS = [
  { id: "id", label: "Photo ID" },
  { id: "phone", label: "Phone" },
  { id: "sober", label: "Currently sober" },
  { id: "insurance", label: "Health insurance or Medicaid" },
  { id: "ssn", label: "Social Security card" },
  { id: "none", label: "None of the above" },
];

function toggle(arr: string[], val: string): string[] {
  return arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
}

export default function HomePage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [city, setCity] = useState("");
  const [needs, setNeeds] = useState<string[]>([]);
  const [situation, setSituation] = useState("");
  const [demographics, setDemographics] = useState<string[]>([]);
  const [has, setHas] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const progress = (step / 4) * 100;

  function useLocation() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setCity(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`),
        () => {}
      );
    }
  }

  async function submit() {
    if (!city.trim()) { setError("Please enter your city or zip code."); return; }
    if (needs.length === 0) { setError("Please select at least one need."); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city, needs, situation, demographics, has }),
      });
      const data = await res.json();
      if (data.sessionId) {
        router.push(`/processing/${data.sessionId}`);
      } else {
        setError("Something went wrong. Please try again.");
        setLoading(false);
      }
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  function nextStep() {
    if (step === 1 && !city.trim()) { setError("Please enter your city or zip code."); return; }
    if (step === 2 && needs.length === 0) { setError("Please select at least one need."); return; }
    setError("");
    setStep(step + 1);
  }

  return (
    <div className="min-h-screen bg-[#f7fafc]">
      {/* Header */}
      <header className="bg-[#1a365d] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[#e6c446] text-2xl">⌂</span>
          <span className="text-white font-bold text-xl tracking-tight">ShelterNav</span>
        </div>
        <button className="text-white text-sm font-semibold border border-white/40 px-3 py-1 rounded">
          Español
        </button>
      </header>

      <main className="max-w-[480px] mx-auto px-4 pt-8 pb-32">
        {/* Hero */}
        <div className="text-center mb-8">
          <h1 className="text-[30px] font-bold text-[#1a365d] leading-[38px] tracking-[-0.01em] mb-3">
            A digital social worker in your pocket.
          </h1>
          <p className="text-[18px] text-[#43474e] leading-[28px]">
            Answer a few questions to find the help you need right now.
          </p>
        </div>

        {/* Progress */}
        <div className="h-1.5 bg-[#e0e3e5] rounded-full mb-8">
          <div
            className="h-1.5 bg-[#1a365d] rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="text-[14px] font-semibold text-[#74777f] mb-4">Step {step} of 4</p>

        {/* Step card */}
        <div className="bg-white border border-[#e2e8f0] rounded-lg p-6 mb-4">
          {step === 1 && (
            <div>
              <div className="flex items-center gap-2 mb-5">
                <span className="text-xl">📍</span>
                <h2 className="text-[20px] font-bold text-[#1a365d]">Where are you located?</h2>
              </div>
              <label className="block text-[16px] font-semibold text-[#181c1e] mb-2">
                City or Zip Code
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && nextStep()}
                placeholder="e.g. 75201 or Dallas, TX"
                className="w-full h-[56px] border-2 border-[#c4c6cf] rounded px-4 text-[18px] text-[#181c1e] focus:border-[#e6c446] focus:outline-none mb-3"
              />
              <button
                onClick={useLocation}
                className="w-full h-[52px] border-2 border-[#1a365d] rounded text-[#1a365d] text-[16px] font-semibold flex items-center justify-center gap-2"
              >
                <span>◎</span> Use my location
              </button>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-[20px] font-bold text-[#1a365d] mb-2">What do you need most?</h2>
              <p className="text-[16px] text-[#43474e] mb-4">Select all that apply.</p>
              <div className="space-y-2">
                {NEEDS.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => setNeeds(toggle(needs, n.id))}
                    className={`w-full text-left px-4 py-3 rounded border-2 text-[17px] transition-colors min-h-[52px] ${
                      needs.includes(n.id)
                        ? "border-[#1a365d] bg-[#f1f4f6] font-semibold text-[#1a365d]"
                        : "border-[#e2e8f0] text-[#181c1e]"
                    }`}
                  >
                    {needs.includes(n.id) ? "✓ " : ""}{n.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="text-[20px] font-bold text-[#1a365d] mb-4">Where are you staying?</h2>
              <div className="space-y-2 mb-8">
                {SITUATIONS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSituation(s.id)}
                    className={`w-full text-left px-4 py-3 rounded border-2 text-[17px] transition-colors min-h-[52px] ${
                      situation === s.id
                        ? "border-[#1a365d] bg-[#f1f4f6] font-semibold text-[#1a365d]"
                        : "border-[#e2e8f0] text-[#181c1e]"
                    }`}
                  >
                    {situation === s.id ? "● " : "○ "}{s.label}
                  </button>
                ))}
              </div>
              <h2 className="text-[20px] font-bold text-[#1a365d] mb-2">About you (optional)</h2>
              <p className="text-[15px] text-[#43474e] mb-3">Helps us find programs made for you.</p>
              <div className="space-y-2">
                {DEMOGRAPHICS.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setDemographics(toggle(demographics, d.id))}
                    className={`w-full text-left px-4 py-3 rounded border-2 text-[16px] transition-colors min-h-[52px] ${
                      demographics.includes(d.id)
                        ? "border-[#1a365d] bg-[#f1f4f6] font-semibold text-[#1a365d]"
                        : "border-[#e2e8f0] text-[#181c1e]"
                    }`}
                  >
                    {demographics.includes(d.id) ? "✓ " : ""}{d.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h2 className="text-[20px] font-bold text-[#1a365d] mb-2">What do you have with you?</h2>
              <p className="text-[15px] text-[#43474e] mb-4">Some programs require certain documents.</p>
              <div className="space-y-2">
                {HAS.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => setHas(toggle(has, h.id))}
                    className={`w-full text-left px-4 py-3 rounded border-2 text-[17px] transition-colors min-h-[52px] ${
                      has.includes(h.id)
                        ? "border-[#1a365d] bg-[#f1f4f6] font-semibold text-[#1a365d]"
                        : "border-[#e2e8f0] text-[#181c1e]"
                    }`}
                  >
                    {has.includes(h.id) ? "✓ " : ""}{h.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {error && (
          <p className="text-[#ba1a1a] text-[16px] mb-4 px-1">{error}</p>
        )}

        <div className="flex gap-3">
          {step > 1 && (
            <button
              onClick={() => setStep(step - 1)}
              className="flex-1 h-[56px] border-2 border-[#1a365d] rounded text-[#1a365d] text-[17px] font-semibold"
            >
              Back
            </button>
          )}
          {step < 4 ? (
            <button
              onClick={nextStep}
              className="flex-1 h-[56px] bg-[#1a365d] rounded text-white text-[17px] font-bold"
            >
              Next
            </button>
          ) : (
            <button
              onClick={submit}
              disabled={loading}
              className="flex-1 h-[56px] bg-[#1a365d] rounded text-white text-[17px] font-bold disabled:opacity-60"
            >
              {loading ? "Finding resources…" : "Find Resources Now"}
            </button>
          )}
        </div>

        {/* Trust signals */}
        <div className="mt-12 flex justify-around">
          {[
            { icon: "🚫", label: "No account needed" },
            { icon: "🔒", label: "No PII collected" },
            { icon: "⏱", label: "Sessions expire 24h" },
          ].map((t) => (
            <div key={t.label} className="flex flex-col items-center gap-1 text-center px-2">
              <span className="text-[28px]">{t.icon}</span>
              <span className="text-[13px] font-semibold text-[#43474e] leading-tight">{t.label}</span>
            </div>
          ))}
        </div>
      </main>

      {/* Fixed emergency bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#e2e8f0] px-4 py-3 flex items-center justify-between">
        <div className="flex gap-4">
          <a href="/privacy" className="text-[14px] text-[#43474e]">Privacy</a>
          <a href="/about" className="text-[14px] text-[#43474e]">About</a>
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
