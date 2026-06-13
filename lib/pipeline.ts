import Groq from "groq-sdk";
import dallaResources from "../data/resources.json";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Persist sessions across Next.js hot-module-reloads in dev
const g = global as typeof global & { __shelternav_sessions?: Map<string, SessionData> };
if (!g.__shelternav_sessions) g.__shelternav_sessions = new Map<string, SessionData>();
const sessions = g.__shelternav_sessions;

export interface IntakeData {
  city: string;
  needs: string[];
  situation: string;
  demographics: string[];
  has: string[];
}

export interface Resource {
  id: string;
  name: string;
  org: string;
  category: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  website: string;
  hours: string;
  serves: string[];
  requires_id: boolean;
  requires_sobriety: boolean;
  intake_process: string;
  what_to_expect: string;
  languages: string[];
  capacity_notes: string;
  tags: string[];
  lat?: number;
  lng?: number;
  score?: number;
}

export interface ResourceAction {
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

export interface PipelineResult {
  urgency_tier: "crisis" | "high" | "moderate";
  primary_need: string;
  plain_summary: string;
  today_checklist: string[];
  this_week: string[];
  suggested_order: string[];
  resource_actions: ResourceAction[];
}

export interface SessionData {
  id: string;
  intake: IntakeData;
  status: "pending" | "processing" | "complete" | "failed";
  result?: PipelineResult;
  stage?: number;
  error?: string;
  created_at: number;
}

export function createSession(intake: IntakeData): string {
  const id = crypto.randomUUID();
  sessions.set(id, { id, intake, status: "pending", stage: 0, created_at: Date.now() });
  return id;
}

export function getSession(id: string): SessionData | undefined {
  return sessions.get(id);
}

export function updateSession(id: string, update: Partial<SessionData>) {
  const s = sessions.get(id);
  if (s) sessions.set(id, { ...s, ...update });
}

function isDallasArea(city: string): boolean {
  const lower = city.toLowerCase().trim();
  if (lower.includes("dallas") || lower.includes("irving") || lower.includes("garland") ||
      lower.includes("mesquite") || lower.includes("carrollton") || lower.includes("richardson")) {
    return true;
  }
  const zipMatch = city.match(/\b(\d{5})\b/);
  if (zipMatch) {
    const zip = parseInt(zipMatch[1]);
    return zip >= 75001 && zip <= 75299;
  }
  return false;
}

async function fetchResourcesForCity(
  city: string,
  needs: string[],
  demographics: string[]
): Promise<Resource[]> {
  if (isDallasArea(city)) {
    return dallaResources as Resource[];
  }

  const resp = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "system",
        content: `You are a knowledgeable social worker. List real homeless services and resources in the specified city.
Return ONLY valid JSON array of 10-15 real organizations you know exist there. Use this schema exactly:
[{
  "id": "slug-name",
  "name": "Organization Name",
  "org": "Parent Org if any",
  "category": "shelter|food|medical|mental_health|recovery|legal|documents|employment|housing",
  "address": "full street address",
  "city": "city name",
  "state": "XX",
  "phone": "(XXX) XXX-XXXX",
  "website": "url or empty string",
  "hours": "hours string",
  "serves": ["everyone" or "men","women","families","veteran","youth"],
  "requires_id": false,
  "requires_sobriety": false,
  "intake_process": "walk-in or call ahead etc",
  "what_to_expect": "brief description",
  "languages": ["English"],
  "capacity_notes": "",
  "tags": ["relevant","tags"],
  "lat": null,
  "lng": null
}]
Only include organizations you are confident exist. Do not invent addresses or phone numbers for organizations you are uncertain about — omit them instead.`,
      },
      {
        role: "user",
        content: `City: ${city}. Person needs: ${needs.join(", ")}. Demographics: ${demographics.join(", ") || "general public"}.
List the most accessible real organizations for these needs in or near ${city}.`,
      },
    ],
    temperature: 0.1,
  });

  try {
    const raw = resp.choices[0].message.content || "[]";
    const match = raw.match(/\[[\s\S]*\]/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function runPipeline(sessionId: string) {
  const session = sessions.get(sessionId);
  if (!session) return;

  updateSession(sessionId, { status: "processing", stage: 1 });

  try {
    const intake = session.intake;

    // Stage 1: Situation Assessment
    const stage1 = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [
        {
          role: "system",
          content: `You are a social worker AI assessing a person's situation.
Respond ONLY with valid JSON:
{
  "urgency_tier": "crisis" | "high" | "moderate",
  "primary_need": string,
  "inferred_needs": string[],
  "barriers": string[],
  "plain_summary": string
}
urgency_tier is "crisis" only for suicidal ideation, medical emergency, or immediate danger.
plain_summary: 1 sentence, 6th grade reading level, empathetic.`,
        },
        {
          role: "user",
          content: `Intake: city=${intake.city}, needs=${intake.needs.join(", ")}, situation=${intake.situation}, demographics=${intake.demographics.join(", ")}, has=${intake.has.join(", ")}`,
        },
      ],
      temperature: 0.2,
    });

    let assessment: {
      urgency_tier: "crisis" | "high" | "moderate";
      primary_need: string;
      inferred_needs: string[];
      barriers: string[];
      plain_summary: string;
    };
    try {
      const raw = stage1.choices[0].message.content || "{}";
      const match = raw.match(/\{[\s\S]*\}/);
      assessment = match ? JSON.parse(match[0]) : null;
      if (!assessment?.urgency_tier) throw new Error("bad parse");
    } catch {
      assessment = {
        urgency_tier: "moderate",
        primary_need: intake.needs[0] || "shelter",
        inferred_needs: [],
        barriers: [],
        plain_summary: `We found resources for your needs in ${intake.city}.`,
      };
    }

    updateSession(sessionId, { stage: 2 });

    // Stage 2: Fetch location-specific resources
    const allNeeds = [...intake.needs, ...(assessment.inferred_needs || [])];
    const userHasId = intake.has.includes("id");
    const userIsSober = intake.has.includes("sober");

    const resources = await fetchResourcesForCity(intake.city, allNeeds, intake.demographics);

    const filtered = resources.filter((r) => {
      if (r.requires_id && !userHasId) return false;
      if (r.requires_sobriety && !userIsSober) return false;
      const needMatch = allNeeds.some(
        (n) =>
          r.category?.includes(n) ||
          r.tags?.some((t) => t.includes(n)) ||
          n.includes(r.category || "")
      );
      const demographicMatch =
        r.serves?.includes("everyone") ||
        intake.demographics.some((d) => r.serves?.includes(d)) ||
        r.serves?.includes("men") ||
        r.serves?.includes("women");
      return needMatch || demographicMatch;
    });

    const candidates = filtered.length > 0 ? filtered : resources.slice(0, 10);

    updateSession(sessionId, { stage: 3 });

    // Stage 3: Score candidates
    const stage3 = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: `You are a social worker. Score resources 0-100 for fit.
Respond ONLY with valid JSON array: [{"id": string, "score": number, "caveat": string | null}]`,
        },
        {
          role: "user",
          content: `Person needs: ${allNeeds.join(", ")}. Situation: ${intake.situation}. Has ID: ${userHasId}. Sober: ${userIsSober}. Demographics: ${intake.demographics.join(", ")}.

Resources:
${candidates.slice(0, 15).map((r) => `- id:${r.id} name:"${r.name}" category:${r.category} requires_id:${r.requires_id} requires_sobriety:${r.requires_sobriety} serves:${(r.serves || []).join(",")} tags:${(r.tags || []).join(",")}`).join("\n")}`,
        },
      ],
      temperature: 0.2,
    });

    let scores: { id: string; score: number; caveat: string | null }[] = [];
    try {
      const raw = stage3.choices[0].message.content || "[]";
      const match = raw.match(/\[[\s\S]*\]/);
      scores = match ? JSON.parse(match[0]) : [];
    } catch {
      scores = candidates.slice(0, 8).map((r) => ({ id: r.id, score: 70, caveat: null }));
    }

    const scoreMap = new Map(scores.map((s) => [s.id, s]));
    const scored = candidates
      .map((r) => ({ ...r, score: scoreMap.get(r.id)?.score ?? 50 }))
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      .slice(0, 8);

    updateSession(sessionId, { stage: 4 });

    // Stage 4: Action plan
    const top5 = scored.slice(0, 5);
    const stage4 = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [
        {
          role: "system",
          content: `You are a social worker creating a plain-language action plan.
Respond ONLY with valid JSON:
{
  "today_checklist": string[],
  "this_week": string[],
  "suggested_order": string[],
  "resource_actions": [
    {
      "resource_id": string,
      "name": string,
      "address": string,
      "phone": string,
      "hours_today": string,
      "why_this_one": string,
      "score": number,
      "caveat": string | null
    }
  ]
}
6th grade reading level. today_checklist: 3-5 specific steps with resource names and times.
resource_actions must be an array (not an object), one entry per top resource.`,
        },
        {
          role: "user",
          content: `Person is in ${intake.city}. Primary need: ${assessment.primary_need}. Urgency: ${assessment.urgency_tier}.

Top resources:
${top5.map((r) => `- id:${r.id} name:"${r.name}" address:"${r.address}" phone:"${r.phone}" hours:"${r.hours}" intake:"${r.intake_process}"`).join("\n")}`,
        },
      ],
      temperature: 0.3,
    });

    let actionPlan: {
      today_checklist: string[];
      this_week: string[];
      suggested_order: string[];
      resource_actions: ResourceAction[];
    };
    try {
      const raw = stage4.choices[0].message.content || "{}";
      const match = raw.match(/\{[\s\S]*\}/);
      actionPlan = match ? JSON.parse(match[0]) : null;
      if (!actionPlan?.today_checklist) throw new Error("bad parse");
    } catch {
      actionPlan = {
        today_checklist: top5.slice(0, 3).map((r) => `Contact ${r.name}: ${r.phone}`),
        this_week: [],
        suggested_order: top5.map((r) => r.name),
        resource_actions: top5.map((r) => ({
          resource_id: r.id,
          name: r.name,
          address: r.address,
          phone: r.phone,
          hours_today: r.hours,
          why_this_one: "",
          score: r.score ?? 70,
          caveat: scoreMap.get(r.id)?.caveat ?? undefined,
          lat: r.lat,
          lng: r.lng,
        })),
      };
    }

    // Build a safe fallback from scored resources — always valid
    const fallbackActions: ResourceAction[] = scored.map((r) => ({
      resource_id: r.id,
      name: r.name,
      address: r.address,
      phone: r.phone,
      hours_today: r.hours,
      why_this_one: "",
      score: r.score ?? 70,
      caveat: scoreMap.get(r.id)?.caveat ?? undefined,
      lat: r.lat,
      lng: r.lng,
    }));

    // Normalize resource_actions — handle array, object, or missing
    let resourceActions: ResourceAction[] = fallbackActions;
    const ra = actionPlan.resource_actions;
    if (Array.isArray(ra) && ra.length > 0) {
      resourceActions = ra.map((item) => {
        const base = scored.find((r) => r.id === item.resource_id);
        return {
          resource_id: item.resource_id ?? base?.id ?? "",
          name: item.name || base?.name || item.resource_id || "",
          address: item.address || base?.address || "",
          phone: item.phone || base?.phone || "",
          hours_today: item.hours_today || base?.hours,
          why_this_one: item.why_this_one || "",
          score: item.score ?? base?.score ?? 70,
          caveat: item.caveat ?? scoreMap.get(item.resource_id)?.caveat ?? undefined,
          lat: base?.lat ?? item.lat,
          lng: base?.lng ?? item.lng,
        };
      });
    } else if (ra && typeof ra === "object" && !Array.isArray(ra)) {
      const entries = Object.entries(ra as Record<string, Partial<ResourceAction>>);
      if (entries.length > 0) {
        resourceActions = entries.map(([id, val]) => {
          const r = scored.find((x) => x.id === id);
          return {
            resource_id: id,
            name: val.name || r?.name || id,
            address: val.address || r?.address || "",
            phone: val.phone || r?.phone || "",
            hours_today: val.hours_today || r?.hours,
            why_this_one: val.why_this_one || "",
            score: val.score ?? r?.score ?? 70,
            caveat: val.caveat ?? scoreMap.get(id)?.caveat ?? undefined,
            lat: r?.lat,
            lng: r?.lng,
          };
        });
      }
    }

    const result: PipelineResult = {
      urgency_tier: assessment.urgency_tier,
      primary_need: assessment.primary_need,
      plain_summary: assessment.plain_summary,
      today_checklist: actionPlan.today_checklist || [],
      this_week: actionPlan.this_week || [],
      suggested_order: actionPlan.suggested_order || [],
      resource_actions: resourceActions,
    };

    updateSession(sessionId, { status: "complete", result, stage: 4 });
  } catch (err) {
    updateSession(sessionId, { status: "failed", error: String(err) });
  }
}
