import "server-only";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { setSetting } from "@/lib/site-gate";
import {
  ALL_SPACE_SLUGS, isKnownSpaceSlug, parseSpaceStatusOverride, resolveSpaceStatus, spaceStatusKey,
  type SpaceStatus, type SpaceStatusOverride,
} from "@/lib/space-status";

/**
 * Server half of the admin Space-status store (lib/space-status.ts
 * carries the pure rules). Overrides live in AppSetting — no schema
 * change — and every write is audit-stamped with the operator who
 * made it. Reads degrade to the kit-gate defaults when the DB is not
 * ready, exactly like the site gate does: the storefront must never
 * break because the override store is unreachable.
 */

export interface ResolvedSpaceStatus {
  slug: string;
  status: SpaceStatus | null;
  source: "override" | "default" | "none";
  override: SpaceStatusOverride | null;
}

export async function getSpaceStatusOverrides(): Promise<Map<string, SpaceStatusOverride>> {
  const out = new Map<string, SpaceStatusOverride>();
  try {
    const rows = await db.appSetting.findMany({
      where: { key: { startsWith: "space:status:" } },
      select: { key: true, value: true },
    });
    for (const row of rows) {
      const slug = row.key.slice("space:status:".length);
      const parsed = parseSpaceStatusOverride(row.value);
      if (parsed && isKnownSpaceSlug(slug)) out.set(slug, parsed);
    }
  } catch { /* DB not ready — defaults rule, same as the site gate */ }
  return out;
}

export async function resolveAllSpaceStatuses(): Promise<ResolvedSpaceStatus[]> {
  const overrides = await getSpaceStatusOverrides();
  return ALL_SPACE_SLUGS.map((slug) => {
    const override = overrides.get(slug) ?? null;
    const { status, source } = resolveSpaceStatus(slug, override);
    return { slug, status, source, override };
  });
}

export async function resolveSpaceStatusForSlug(slug: string): Promise<SpaceStatus | null> {
  const overrides = await getSpaceStatusOverrides();
  return resolveSpaceStatus(slug, overrides.get(slug) ?? null).status;
}

function operatorLabel(operator: User): string {
  return operator.whopUsername ?? operator.name ?? operator.id;
}

export async function setSpaceStatus(
  operator: User,
  slug: string,
  status: SpaceStatus,
): Promise<SpaceStatusOverride> {
  if (!isKnownSpaceSlug(slug)) throw new Error(`Unknown Space slug: ${slug}`);
  const record: SpaceStatusOverride = { status, by: operatorLabel(operator), at: new Date().toISOString() };
  await setSetting(spaceStatusKey(slug), JSON.stringify(record));
  return record;
}

/** Remove the override — the Space falls back to its kit-gate default. */
export async function clearSpaceStatusOverride(operator: User, slug: string): Promise<void> {
  if (!isKnownSpaceSlug(slug)) throw new Error(`Unknown Space slug: ${slug}`);
  void operator; // the delete itself is the audit event; updatedAt on the row is gone with it
  await db.appSetting.deleteMany({ where: { key: spaceStatusKey(slug) } });
}
