import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionOperator } from "@/lib/site-gate";
import { getBridgeAccountView } from "@/lib/muse-bridge";
import { mapMemberLookup, mapMemberSummary } from "@/lib/member-lookup";

export const runtime = "nodejs";

const headers = { "Cache-Control": "no-store" };
const candidateLimit = 10;
type SearchRow = Parameters<typeof mapMemberSummary>[0] & { rank: bigint; whopId: string | null; unicodeSlugs: string | null };

export async function GET(request: Request) {
  if (!await getSessionOperator()) {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  }
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query) return NextResponse.json({ candidates: [] }, { headers });
  const rows = await db.$queryRaw<SearchRow[]>`
    WITH needle(term) AS (SELECT lower(${query})), terms AS (
      SELECT u.id, u.name, u.whopUsername, u.email, u.plan, u.createdAt, u.whopId,
        CASE WHEN u.id = ${query} THEN 2
          WHEN lower(u.id) = term OR lower(u.whopId) = term OR lower(u.email) = term
            OR lower(u.whopUsername) = term OR lower(u.name) = term OR EXISTS (
              SELECT 1 FROM HiredAgent AS a WHERE a.userId = u.id AND lower(a.slug) = term
            ) THEN 1
          WHEN instr(lower(u.whopUsername), term) > 0 OR instr(lower(u.name), term) > 0 THEN 0
          ELSE -1 END AS rank,
        length(CAST(u.id || u.email || coalesce(u.whopId, '') || coalesce(u.whopUsername, '') || coalesce(u.name, '') AS BLOB))
          <> length(u.id || u.email || coalesce(u.whopId, '') || coalesce(u.whopUsername, '') || coalesce(u.name, ''))
          OR EXISTS (SELECT 1 FROM HiredAgent AS a WHERE a.userId = u.id AND length(CAST(a.slug AS BLOB)) <> length(a.slug)) AS hasUnicode
      FROM User AS u CROSS JOIN needle
    ), ascii_matches AS (
      SELECT * FROM terms WHERE NOT hasUnicode AND rank >= 0
      ORDER BY rank DESC, createdAt DESC, id ASC LIMIT ${candidateLimit}
    )
    SELECT ascii_matches.*, NULL AS unicodeSlugs FROM ascii_matches
    UNION ALL
    SELECT terms.*, (SELECT json_group_array(a.slug) FROM HiredAgent AS a WHERE a.userId = terms.id AND a.slug IS NOT NULL)
    FROM terms WHERE hasUnicode OR ${/[^\x00-\x7f]/.test(query) ? 1 : 0} = 1 AND rank < 0
  `;
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const exact = new RegExp(`^(?:${literal})(?![\\s\\S])`, "iu");
  const partial = new RegExp(literal, "iu");
  const matches = rows.map((row) => {
    if (row.unicodeSlugs === null) return { row, rank: Number(row.rank) };
    const slugs: string[] = JSON.parse(row.unicodeSlugs);
    const names = [row.whopUsername, row.name];
    const rank = row.id === query ? 2
      : [row.id, row.whopId, row.email, ...names, ...slugs].some((value) => value !== null && exact.test(value)) ? 1
      : names.some((value) => value !== null && partial.test(value)) ? 0 : -1;
    return { row, rank };
  }).filter(({ rank }) => rank >= 0);
  matches.sort((left, right) => right.rank - left.rank || right.row.createdAt.getTime() - left.row.createdAt.getTime()
    || (left.row.id < right.row.id ? -1 : 1));
  const [first, second] = matches;
  if (!first || (second && first.rank === second.rank)) {
    return NextResponse.json({ candidates: matches.slice(0, candidateLimit).map(({ row }) => mapMemberSummary(row)) }, { headers });
  }

  const user = await db.user.findUnique({
    where: { id: first.row.id },
    include: {
      referredBy: { select: { name: true, whopUsername: true } },
      brands: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 1, select: { name: true, website: true } },
      hiredAgents: { select: { slug: true, name: true, templateKey: true, status: true } },
      engineLinks: { select: { partner: true, url: true } },
    },
  });
  if (!user) return NextResponse.json({ candidates: [] }, { headers });
  const view = user.whopId?.trim() ? await getBridgeAccountView(user) : null;
  return NextResponse.json({ member: mapMemberLookup(user, view, user.engineLinks) }, { headers });
}
