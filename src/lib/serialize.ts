import type { BrandProfile } from "@prisma/client";
import type { BrandDTO } from "@/lib/types";

/**
 * Serializers for kept surfaces. The Campaign/Asset/Mission/Army
 * serializers that used to live here were retired with their models
 * in the 2026-11-30 lean reset; agent/application serialization lives
 * in lib/agent-profile.ts and lib/application.ts.
 */

export function serializeBrand(b: BrandProfile): BrandDTO {
  return {
    id: b.id,
    name: b.name,
    website: b.website,
    industry: b.industry,
    description: b.description,
    products: b.products,
    audience: b.audience,
    voice: b.voice,
    languages: safeParse<string[]>(b.languages, ["en"]),
    cta: b.cta,
    links: b.links,
    research: b.researchJson ? safeParse<BrandDTO["research"]>(b.researchJson, null) : null,
    createdAt: b.createdAt.toISOString(),
  };
}

export function safeParse<T>(json: string, fallback: T): T {
  try {
    const v = JSON.parse(json);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
