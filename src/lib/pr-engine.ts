import type { ProfileDTO } from "@/lib/types";
import { researchBrand, type EngineResearch } from "@/lib/engine";
import { fetchWithEgress } from "@/lib/egress";

// ─── Text generation backend (Starimg) ──────────────────────────────
// Slice 1 of the P&R rewire (REWIRE-DESIGN.md): every text call in this
// module runs on Starimg chat completions — the same provider and env
// names the agent runner already uses (STARIMG_API_KEY / STARIMG_BASE_URL).
// The Z.ai SDK this module originally ran on only exists on its home
// build platform, so it has been removed from the text path entirely.
// Image generation is slice 2 and stays unwired until Dave picks the lane.

function starimgConfig(): { key: string; base: string } | null {
  const key = process.env.STARIMG_API_KEY?.trim();
  if (!key) return null;
  const base = (process.env.STARIMG_BASE_URL?.trim() || "https://ai.starimg.ru/v1").replace(/\/$/, "");
  return { key, base };
}

let modelListPromise: Promise<string[]> | null = null;

async function starimgModels(cfg: { key: string; base: string }): Promise<string[]> {
  if (!modelListPromise) {
    modelListPromise = (async () => {
      try {
        const res = await fetch(`${cfg.base}/models`, {
          headers: { Authorization: ["Bearer", cfg.key].join(" ") },
        });
        if (!res.ok) return [];
        const json = (await res.json()) as { data?: Array<{ id?: string }> };
        return (json.data ?? []).map((m) => m.id).filter((id): id is string => typeof id === "string");
      } catch {
        return [];
      }
    })();
  }
  return modelListPromise;
}

async function pickTextModel(cfg: { key: string; base: string }): Promise<string> {
  const preferred = process.env.STARIMG_TEXT_MODEL?.trim();
  if (preferred) return preferred;
  const live = await starimgModels(cfg);
  for (const candidate of ["gpt-6-luna", "claude-haiku-4-5"]) {
    if (live.includes(candidate)) return candidate;
  }
  return live[0] ?? "gpt-6-luna";
}

// ─── Robust JSON extraction from LLM output ─────────────────────────
export function parseJsonSafe<T>(raw: string): T | null {
  if (!raw) return null;
  let text = raw.trim();
  // strip markdown fences if present
  text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(text) as T;
  } catch {
    // attempt to find the outermost JSON object
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function llm(system: string, user: string): Promise<string> {
  const cfg = starimgConfig();
  if (!cfg) {
    throw new Error(
      "STARIMG_API_KEY is not set in the app environment — the operator sets it at deploy (Railway env) and the text engine picks it up.",
    );
  }
  const model = await pickTextModel(cfg);
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${cfg.base}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: ["Bearer", cfg.key].join(" ") },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
      });
      if (!res.ok) throw new Error(`Text engine answered HTTP ${res.status}`);
      const completion = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = completion.choices?.[0]?.message?.content;
      if (!content || !content.trim()) throw new Error("Empty response from generation engine");
      return content;
    } catch (err) {
      lastError = err;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 900));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Generation engine unavailable");
}

/** Shared text completion for routes that used to call the Z.ai SDK directly. */
export async function chatCompletion(system: string, user: string): Promise<string> {
  return llm(system, user);
}

// ─── Website research (real fetch, then LLM synthesis) ──────────────
function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export interface WebsiteResearchResult {
  pageText: string | null;
  title: string | null;
  metaDescription: string | null;
  researched: boolean;
}

export async function researchWebsite(url: string): Promise<WebsiteResearchResult> {
  const result: WebsiteResearchResult = { pageText: null, title: null, metaDescription: null, researched: false };
  let normalized = url.trim();
  if (!/^https?:\/\//i.test(normalized)) normalized = `https://${normalized}`;
  try {
    // Egress policy: the member supplies this URL. Validate it (and
    // every redirect hop) against the SSRF rules before fetching —
    // a blocked URL simply yields no research.
    const res = await fetchWithEgress(normalized, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; PRContentFactory/1.0; +research-bot)" },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return result;
    const html = (await res.text()).slice(0, 400_000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch) result.title = stripHtml(titleMatch[1]).slice(0, 200);
    const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i);
    if (descMatch) result.metaDescription = descMatch[1].slice(0, 300);
    result.pageText = stripHtml(html).slice(0, 6000);
    result.researched = result.pageText.length > 40;
    return result;
  } catch {
    return result;
  }
}

const PROFILE_SYSTEM = `You are P&R RESEARCH, the business intelligence unit of the Plunder & Riffle content engine.
Analyze the provided business signals and return a concise, factual business profile.
Respond with STRICT JSON only, no markdown, no commentary:
{"name":string,"industry":string,"description":string (2-3 sentences, marketing-ready),"products":string[] (up to 6),"audience":string,"sellingPoints":string[] (up to 5),"differentiators":string[] (up to 3),"primaryLanguage":string (ISO code like "en"),"suggestedLanguages":string[] (2-4 ISO codes),"suggestedTones":string[] (2-3 keys from: funny,sarcastic,professional,educational,controversial,inspirational,casual,bold,storytelling,sales)}
Never invent facts that are not supported by the signals. If signals are thin, keep entries short and generic-honest rather than fabricating specifics.`;

export async function buildProfileFromSignals(opts: {
  website?: string;
  pageText?: string | null;
  title?: string | null;
  metaDescription?: string | null;
  description?: string;
  idea?: string;
}): Promise<ProfileDTO> {
  const signals: string[] = [];
  if (opts.website) signals.push(`Website: ${opts.website}`);
  if (opts.title) signals.push(`Page title: ${opts.title}`);
  if (opts.metaDescription) signals.push(`Meta description: ${opts.metaDescription}`);
  if (opts.pageText) signals.push(`Page content (truncated):\n${opts.pageText}`);
  if (opts.description) signals.push(`Owner-provided description:\n${opts.description}`);
  if (opts.idea) signals.push(`Idea to build a business around:\n${opts.idea}`);

  const raw = await llm(PROFILE_SYSTEM, signals.join("\n\n"));
  const parsed = parseJsonSafe<Partial<ProfileDTO>>(raw);
  if (!parsed || !parsed.name || !parsed.description) {
    throw new Error("Could not build a reliable business profile from these signals");
  }
  return {
    name: String(parsed.name),
    industry: parsed.industry ? String(parsed.industry) : undefined,
    description: String(parsed.description),
    products: Array.isArray(parsed.products) ? parsed.products.map(String).slice(0, 6) : [],
    audience: parsed.audience ? String(parsed.audience) : undefined,
    sellingPoints: Array.isArray(parsed.sellingPoints) ? parsed.sellingPoints.map(String).slice(0, 5) : [],
    differentiators: Array.isArray(parsed.differentiators) ? parsed.differentiators.map(String).slice(0, 3) : [],
    website: opts.website,
    primaryLanguage: parsed.primaryLanguage ? String(parsed.primaryLanguage) : "en",
    suggestedLanguages: Array.isArray(parsed.suggestedLanguages) ? parsed.suggestedLanguages.map(String) : ["en"],
    suggestedTones: Array.isArray(parsed.suggestedTones) ? parsed.suggestedTones.map(String) : ["casual"],
  };
}

/**
 * Brand profile built on P&R deep research (slice 3). The engine's
 * research_brand digests the member's website into sourced brand
 * knowledge; that digest feeds the profile builder, and the engine's
 * own findings win on the fields it speaks to directly (name,
 * description, audience, angles). Runs on the bridge key — the member
 * is not logged in to P&R and holds no key yet.
 */
export async function buildProfileFromResearch(opts: {
  brandName: string;
  website: string;
}): Promise<{ profile: ProfileDTO; research: EngineResearch }> {
  const research = await researchBrand({ url: opts.website });
  const dto = await buildProfileFromSignals({
    website: opts.website,
    pageText: research.digest,
    title: opts.brandName,
  });
  dto.name = research.brandName || opts.brandName;
  if (research.analysisSummary) dto.description = research.analysisSummary;
  if (research.audience) dto.audience = research.audience;
  dto.website = opts.website;
  const angles = research.angles.filter((a) => !dto.sellingPoints.includes(a));
  dto.sellingPoints = [...angles, ...dto.sellingPoints].slice(0, 6);
  if (research.offer && !dto.products.some((p) => p.toLowerCase().includes(research.offer!.slice(0, 24).toLowerCase()))) {
    dto.products = [research.offer, ...dto.products].slice(0, 6);
  }
  return { profile: dto, research };
}
