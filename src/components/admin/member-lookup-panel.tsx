"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BYOK_SAVED_LABELS, SAVED_KEYS } from "@/lib/bridge-byok";
import type { MemberLookupDetail, MemberLookupResult } from "@/lib/member-lookup";

function MemberDetail({ whop, engine }: MemberLookupDetail) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Whop side</CardTitle></CardHeader>
          <CardContent className="space-y-3 break-words text-sm">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt>Name</dt><dd>{whop.name ?? "—"}</dd>
              <dt>Email</dt><dd>{whop.email}</dd>
              <dt>User ID</dt><dd>{whop.id}</dd>
              <dt>Whop ID</dt><dd>{whop.whopId ?? "—"}</dd>
              <dt>Whop username</dt><dd>{whop.whopUsername ?? "—"}</dd>
              <dt>Plan</dt><dd>{whop.plan} ({whop.planSource})</dd>
              <dt>Plan updated</dt><dd>{whop.planUpdatedAt ?? "—"}</dd>
              <dt>Created</dt><dd>{whop.createdAt}</dd>
              <dt>Referral code</dt><dd>{whop.refCode ?? "—"}</dd>
              <dt>Referred by</dt><dd>{[whop.referredBy?.name, whop.referredBy?.whopUsername].filter(Boolean).join(" · ") || "—"}</dd>
              <dt className="font-semibold">Free-gen pool</dt><dd>{whop.freeGenBalance}</dd>
              <dt>Brand</dt><dd>{whop.brand ? [whop.brand.name, whop.brand.website].filter(Boolean).join(" · ") : "—"}</dd>
            </dl>
            <div>
              <h3 className="font-medium">Agents</h3>
              <ul>{whop.agents.length ? whop.agents.map((agent, index) => (
                <li key={agent.slug ?? index}>{[agent.name, agent.kind, agent.slug, agent.status].filter(Boolean).join(" · ")}</li>
              )) : <li>None</li>}</ul>
            </div>
            <div>
              <h3 className="font-medium">Engine links</h3>
              <ul>{whop.engineLinks.length ? whop.engineLinks.map(({ step, url }) => (
                <li key={step}>{step}: {url}</li>
              )) : <li>None</li>}</ul>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Engine side</CardTitle></CardHeader>
          <CardContent className="space-y-3 break-words text-sm">
            {engine.status === "no_whop_id" ? <p>No Whop ID; engine lookup skipped.</p> : (
              <>
                {engine.error !== null || engine.errorCode !== null ? (
                  <p className="text-destructive">engine read failed: {engine.error ?? engine.errorCode}{engine.error && engine.errorCode ? ` (${engine.errorCode})` : ""}</p>
                ) : (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                    <dt>Connection</dt><dd>{engine.connected ? "Connected" : "Not connected"}</dd>
                    <dt>Bot plan</dt><dd>{engine.botPlan}</dd>
                    <dt className="font-semibold">Engine credits</dt><dd>{engine.credits ?? "Unavailable"}</dd>
                    <dt>Granted</dt><dd>{engine.granted}</dd>
                    <dt>Period</dt><dd>{engine.period ?? "—"}</dd>
                  </dl>
                )}
                <div>
                  <h3 className="font-medium">Unlocks</h3>
                  <ul>{SAVED_KEYS.map((key) => (
                    <li key={key}>{BYOK_SAVED_LABELS[key]}: {engine.byok ? (engine.byok.saved[key] ? "Saved" : "Not saved") : "Unavailable"}</li>
                  ))}</ul>
                  <p>Own render worker: {engine.byok ? (engine.byok.ownWorker ? "Yes" : "No") : "Unavailable"}</p>
                  <p>MP4 quote: {engine.byok?.mp4QuoteCredits == null ? "Unavailable" : `${engine.byok.mp4QuoteCredits} credits`}</p>
                </div>
                {engine.rewards && (
                  <p>BYOK rewards: {engine.rewards.earned} of {engine.rewards.total} earned ({engine.rewards.enabled ? "enabled" : "disabled"})</p>
                )}
                <div>
                  <h3 className="font-medium">Active bridge tokens</h3>
                  <ul>{engine.activeTokens.length ? engine.activeTokens.map((token, index) => (
                    <li key={index}>{token.scope} · budget {token.budgetCredits} · spent {token.spentCredits} · expires {token.expiresAt}</li>
                  )) : <li>None</li>}</ul>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
      <a className="text-sm underline" href="#grant-credits">Open Grant credits</a>
    </div>
  );
}

export function MemberLookupPanel() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<MemberLookupResult | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  async function search(term: string) {
    setLoading(true);
    setError(false);
    setResult(null);
    try {
      const response = await fetch(`/api/admin/member-lookup?q=${encodeURIComponent(term)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Lookup failed");
      setResult(await response.json());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Member lookup</CardTitle>
        <p className="text-sm text-muted-foreground">Search by email, Whop username, name, user ID, Whop ID, or agent slug.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (!loading && query.trim()) void search(query); }}>
          <Input aria-label="Search members" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Email, name, or agent slug" />
          <Button type="submit" disabled={loading || !query.trim()}>{loading ? "Searching…" : "Search"}</Button>
        </form>
        {error && <p role="alert" className="text-sm text-destructive">Member lookup failed. Try again.</p>}
        {result && "candidates" in result && (
          result.candidates.length ? <ul className="space-y-2">{result.candidates.map((candidate) => (
            <li key={candidate.id}>
              <button type="button" className="w-full break-words rounded-md border p-3 text-left text-sm hover:bg-muted"
                onClick={() => { setQuery(candidate.id); void search(candidate.id); }}>
                <strong>{candidate.name ?? candidate.email}</strong>
                <span className="block text-muted-foreground">
                  {[candidate.whopUsername, candidate.email, candidate.plan, candidate.id, candidate.createdAt].filter(Boolean).join(" · ")}
                </span>
              </button>
            </li>
          ))}</ul> : <p className="text-sm text-muted-foreground">No matching members.</p>
        )}
        {result && "member" in result && <MemberDetail {...result.member} />}
      </CardContent>
    </Card>
  );
}
