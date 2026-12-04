"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

/**
 * Spaces — admin management of Spaces, access, and traffic
 * (Dave, 2026-12-04). Rides /api/admin/spaces (+ /access):
 *   - storefront status per Space: kit-gate default, overridable
 *     cleared <-> coming-soon (AppSetting store, audit-stamped);
 *   - referral-unlock thresholds for Whop-gated Spaces only, written
 *     through the engine's own operator tool — its words, including
 *     refusals, are shown as they arrive;
 *   - per-member access lookup: every Space + why, from the same
 *     entitlement reads the product uses;
 *   - traffic: first-party PageView rollup (last 30 days). Checkout
 *     clicks happen on whop.com and are NOT tracked here — the panel
 *     says so instead of inventing a number.
 */

interface SpaceRow {
  slug: string;
  name: string;
  status: string | null;
  statusSource: string;
  override: { status: string; by: string; at: string } | null;
  paid: boolean | null;
  priceUsd: number | null;
  requiresKey: boolean | null;
  whopPlanId: string | null;
  thresholdEligible: boolean;
  kit: { repo: string; commit: string; gitUrl: string } | null;
}

interface Traffic {
  storefrontViews: number;
  kitsIndexViews: number;
  perSpace: Record<string, number>;
  topReferrers: Array<{ name: string; count: number }>;
  totalViews: number;
}

interface SpacesPayload {
  spaces: SpaceRow[];
  thresholds: Record<string, unknown> | null;
  thresholdsError: string | null;
  traffic: Traffic;
  trafficWindowDays: number;
}

interface AccessPayload {
  member: { id: string; email: string; name: string | null; whopUsername: string | null };
  spaces: Array<{ slug: string; name: string; access: string; reasons: string[] }>;
  bridge: { connected: boolean; credits: number | null; byokSaved: string[] | null; coreSavesComplete: boolean | null } | null;
  referrals: { siteRecordedCount: number; note: string };
  engine: Record<string, unknown> | null;
  engineError: string | null;
}

/** The engine's threshold list shape is its own — pull a slug's value
 *  out of whatever it returned (array of rows or a slug-keyed map). */
function thresholdFor(thresholds: Record<string, unknown> | null, slug: string): number | null {
  if (!thresholds) return null;
  const direct = thresholds[slug];
  if (typeof direct === "number") return direct;
  if (direct && typeof direct === "object" && typeof (direct as { referralsRequired?: unknown }).referralsRequired === "number") {
    return (direct as { referralsRequired: number }).referralsRequired;
  }
  for (const value of Object.values(thresholds)) {
    if (Array.isArray(value)) {
      for (const row of value) {
        if (row && typeof row === "object") {
          const r = row as { spaceSlug?: unknown; slug?: unknown; referralsRequired?: unknown; required?: unknown };
          if ((r.spaceSlug === slug || r.slug === slug) && typeof (r.referralsRequired ?? r.required) === "number") {
            return (r.referralsRequired ?? r.required) as number;
          }
        }
      }
    }
  }
  return null;
}

export function SpacesAdminPanel() {
  const [data, setData] = useState<SpacesPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [thresholdInputs, setThresholdInputs] = useState<Record<string, string>>({});

  const [term, setTerm] = useState("");
  const [candidates, setCandidates] = useState<Array<{ id: string; name: string | null; whopUsername: string | null; email: string }>>([]);
  const [access, setAccess] = useState<AccessPayload | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/spaces", { cache: "no-store" });
      const json = (await res.json()) as SpacesPayload & { error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Spaces.");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const post = useCallback(async (body: Record<string, unknown>, key: string) => {
    setBusy(key);
    try {
      const res = await fetch("/api/admin/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The change failed.");
    } finally {
      setBusy(null);
    }
  }, [load]);

  const search = useCallback(async () => {
    setAccessError(null);
    setAccess(null);
    try {
      const res = await fetch(`/api/admin/member-lookup?q=${encodeURIComponent(term)}`, { cache: "no-store" });
      const json = (await res.json()) as { candidates?: typeof candidates; member?: { whop: { id: string } } };
      if (json.member?.whop?.id) {
        setCandidates([]);
        await loadAccess(json.member.whop.id);
      } else {
        setCandidates(json.candidates ?? []);
      }
    } catch {
      setAccessError("Member search failed.");
    }
  }, [term]);

  const loadAccess = useCallback(async (userId: string) => {
    try {
      const res = await fetch(`/api/admin/spaces/access?userId=${encodeURIComponent(userId)}`, { cache: "no-store" });
      const json = (await res.json()) as AccessPayload & { error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setAccess(json);
    } catch (err) {
      setAccessError(err instanceof Error ? err.message : "Access lookup failed.");
    }
  }, []);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Spaces — storefront status, kits, referral thresholds</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
          {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
          {data?.thresholdsError && (
            <p className="text-sm text-muted-foreground">
              Referral thresholds could not be read from the engine: {data.thresholdsError} Threshold values below show “unknown” rather than a guess.
            </p>
          )}
          {data?.spaces.map((space) => {
            const threshold = thresholdFor(data.thresholds, space.slug);
            return (
              <div key={space.slug} className="rounded-md border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{space.name}</strong>
                  <span className="text-xs text-muted-foreground">{space.slug}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-xs ${space.status === "cleared" ? "bg-primary text-primary-foreground" : ""}`}>
                    {space.status === "cleared" ? "Live (cleared)" : space.status === "coming-soon" ? "Coming Soon" : "No gate status"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {space.statusSource === "override"
                      ? `override by ${space.override?.by ?? "?"}${space.override?.at ? ` · ${space.override.at.slice(0, 10)}` : ""}`
                      : "kit-gate default"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {space.paid ? `$${space.priceUsd} one-time${space.whopPlanId ? ` · plan ${space.whopPlanId}` : ""}` : "Free shelf"}
                  {space.requiresKey ? " · dual gate (purchase + bridge record)" : ""}
                  {space.kit ? <> · kit <a className="underline" href={space.kit.gitUrl} target="_blank" rel="noreferrer">{space.kit.repo}</a> @ {space.kit.commit.slice(0, 7)}</> : " · no kit pin on record"}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {space.status !== "cleared" && (
                    <Button size="sm" disabled={busy === space.slug} onClick={() => void post({ action: "set-status", slug: space.slug, status: "cleared" }, space.slug)}>
                      Mark cleared (go live)
                    </Button>
                  )}
                  {space.status !== "coming-soon" && (
                    <Button size="sm" variant="outline" disabled={busy === space.slug} onClick={() => void post({ action: "set-status", slug: space.slug, status: "coming-soon" }, space.slug)}>
                      Mark Coming Soon
                    </Button>
                  )}
                  {space.statusSource === "override" && (
                    <Button size="sm" variant="ghost" disabled={busy === space.slug} onClick={() => void post({ action: "clear-override", slug: space.slug }, space.slug)}>
                      Reset to default
                    </Button>
                  )}
                  {space.thresholdEligible && (
                    <span className="ml-2 flex items-center gap-1 text-sm">
                      <span className="text-muted-foreground">
                        Referral unlock: {data.thresholdsError ? "unknown" : threshold === null ? "not set" : `${threshold} referrals`}
                      </span>
                      <Input
                        className="w-16" type="number" min={1} placeholder="3"
                        value={thresholdInputs[space.slug] ?? ""}
                        onChange={(e) => setThresholdInputs((s) => ({ ...s, [space.slug]: e.target.value }))}
                        aria-label={`Referrals required for ${space.name}`}
                      />
                      <Button
                        size="sm" variant="outline" disabled={busy === `${space.slug}:threshold`}
                        onClick={() => void post({ action: "set-threshold", slug: space.slug, referralsRequired: Number(thresholdInputs[space.slug] || 3) }, `${space.slug}:threshold`)}
                      >
                        Set threshold
                      </Button>
                    </span>
                  )}
                  {!space.thresholdEligible && space.paid && (
                    <span className="text-xs text-muted-foreground">No referral threshold — {space.requiresKey ? "key-gated (dual-gate class, like Find Leads)" : "not Whop-gated"}.</span>
                  )}
                </div>
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground">
            Status flips write the AppSetting override store and drive the storefront gate (the /spaces page reads /api/spaces/status; the /kits storefront reads the same resolver). Holders of a Space keep their access either way — this only opens or closes the storefront door.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Member access — who can reach what, and why</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Name, email, Whop username, or member id" aria-label="Member search" />
            <Button onClick={() => void search()}>Search</Button>
          </div>
          {candidates.length > 0 && (
            <ul className="space-y-1 text-sm">
              {candidates.map((c) => (
                <li key={c.id}>
                  <button className="underline" onClick={() => void loadAccess(c.id)}>
                    {c.whopUsername ?? c.name ?? c.email} — {c.email}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {accessError && <p className="text-sm text-destructive">{accessError}</p>}
          {access && (
            <div className="space-y-3">
              <p className="text-sm"><strong>{access.member.whopUsername ?? access.member.name ?? access.member.email}</strong> · {access.member.email}</p>
              {access.bridge && (
                <p className="text-sm text-muted-foreground">
                  Bridge: {access.bridge.connected ? "connected" : "not connected"} · credits {access.bridge.credits ?? "—"} ·
                  BYOK saves: {access.bridge.byokSaved?.length ? access.bridge.byokSaved.join(", ") : "none read"} ·
                  core saves (LLM/Fish/Giphy/here.now) {access.bridge.coreSavesComplete === null ? "unknown" : access.bridge.coreSavesComplete ? "complete" : "incomplete"}
                </p>
              )}
              <p className="text-sm text-muted-foreground">Referrals recorded on this site: {access.referrals.siteRecordedCount}. {access.referrals.note}</p>
              <ul className="space-y-2">
                {access.spaces.map((s) => (
                  <li key={s.slug} className="rounded-md border p-2 text-sm">
                    <strong>{s.name}</strong> — {s.access}
                    <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                      {s.reasons.map((r) => <li key={r}>{r}</li>)}
                    </ul>
                  </li>
                ))}
              </ul>
              {access.engineError && <p className="text-sm text-muted-foreground">Engine detail unavailable: {access.engineError}</p>}
              {access.engine && (
                <details className="text-sm">
                  <summary>Engine record (admin_user_detail, verbatim)</summary>
                  <pre className="mt-2 overflow-auto rounded bg-muted p-2 text-xs">{JSON.stringify(access.engine, null, 2)}</pre>
                </details>
              )}
              <p className="text-xs text-muted-foreground">
                Manual grant / revoke rides the existing Space grants panel (Ops tab) — it writes the engine&apos;s grant store, audit-stamped there.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Traffic — first-party page views, last {data?.trafficWindowDays ?? 30} days</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {!data && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
          {data && data.traffic.totalViews === 0 && (
            <p className="text-sm">No traffic recorded yet in this window. (The /spaces page itself only started sending its page-view beacon with this build — earlier /spaces visits were never collected.)</p>
          )}
          {data && data.traffic.totalViews > 0 && (
            <>
              <p className="text-sm">
                Storefront (/spaces): <strong>{data.traffic.storefrontViews}</strong> views · /kits index (legacy, retiring to a redirect): <strong>{data.traffic.kitsIndexViews}</strong> · all paths: {data.traffic.totalViews}
              </p>
              <ul className="grid gap-1 text-sm sm:grid-cols-2">
                {data.spaces.map((s) => (
                  <li key={s.slug} className="flex justify-between rounded border px-2 py-1">
                    <span>{s.name}</span><strong>{data.traffic.perSpace[s.slug] ?? 0}</strong>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted-foreground">
                Top referrers to storefront + Space pages: {data.traffic.topReferrers.map((r) => `${r.name} (${r.count})`).join(", ") || "none recorded"}
              </p>
            </>
          )}
          <p className="text-xs text-muted-foreground">
            Source: PageView (first-party beacon, path + referrer host only). Checkout clicks happen on whop.com and are not tracked here — Whop&apos;s own dashboard holds those; nothing here estimates them.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
