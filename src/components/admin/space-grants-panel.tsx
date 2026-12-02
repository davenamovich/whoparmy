"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

/**
 * Space access — grants + member access detail (Dave, 2026-12-01
 * spec; /admin UI 2026-12-02).
 *
 * Rides the engine's hidden operator tools through
 * /api/admin/space-grants (lib/space-admin): the grants store lives
 * on the bot, the gateway's one entitlement function honors an active
 * grant, and this panel is only the operator's window onto it. A 24h
 * grant IS the Free Space of the Day mechanic. Errors from the engine
 * (including its platform-operator refusal) are shown as they arrive.
 */

interface GrantView {
  id: string;
  memberId: string;
  spaceSlug: string;
  grantedBy: string;
  note: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  revokedBy: string | null;
  createdAt: string;
  status: "active" | "revoked" | "expired";
  active: boolean;
}

interface MemberDetail {
  memberId: string;
  telegramId: number | null;
  whopEmail: string | null;
  displayName: string | null;
  username: string | null;
  credits: number | null;
  entitlements: { free: string[]; whop: string[]; grant: string[] };
  activeGrants: number;
  spaceRuns: { total: number; done: number; failed: number };
  found: boolean;
  grants: GrantView[];
  recentJobs: Array<{
    id: string;
    space: string | null;
    action: string | null;
    status: string;
    chargedCredits: number | null;
    refunded: boolean;
    createdAt: string;
  }>;
  spaceCreditTotals: { charges: number; spentCredits: number; refundedCredits: number; netCredits: number };
}

type TargetKind = "whopEmail" | "memberId" | "telegramId";
const TARGET_LABELS: Record<TargetKind, string> = {
  whopEmail: "Whop email",
  memberId: "Engine member id",
  telegramId: "Telegram id",
};

const EXPIRY_OPTIONS = [
  { value: "none", label: "No expiry" },
  { value: "24h", label: "24 hours (Free Space of the Day)" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
] as const;

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

async function callApi(url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : `Request failed (${res.status})`);
  return data;
}

function TargetFields({
  kind,
  setKind,
  value,
  setValue,
  idPrefix,
}: {
  kind: TargetKind;
  setKind: (k: TargetKind) => void;
  value: string;
  setValue: (v: string) => void;
  idPrefix: string;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Member, by
        <select
          aria-label="Identify the member by"
          className="ml-2 block rounded-md border bg-background px-2 py-2 text-sm normal-case tracking-normal"
          value={kind}
          onChange={(e) => setKind(e.target.value as TargetKind)}
        >
          {(Object.keys(TARGET_LABELS) as TargetKind[]).map((k) => (
            <option key={k} value={k}>
              {TARGET_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-56 flex-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {TARGET_LABELS[kind]}
        <Input
          id={`${idPrefix}-target`}
          className="mt-1 normal-case tracking-normal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={kind === "whopEmail" ? "member@example.com" : kind === "telegramId" ? "745596535" : "engine member id"}
          autoComplete="off"
        />
      </label>
    </div>
  );
}

export function SpaceGrantsPanel() {
  const [grants, setGrants] = useState<GrantView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [gKind, setGKind] = useState<TargetKind>("whopEmail");
  const [gTarget, setGTarget] = useState("");
  const [spaceSlug, setSpaceSlug] = useState("listing-pull");
  const [expiry, setExpiry] = useState<(typeof EXPIRY_OPTIONS)[number]["value"]>("none");
  const [note, setNote] = useState("");

  const [dKind, setDKind] = useState<TargetKind>("whopEmail");
  const [dTarget, setDTarget] = useState("");
  const [detail, setDetail] = useState<MemberDetail | null>(null);

  const loadGrants = useCallback(async () => {
    try {
      const data = await callApi("/api/admin/space-grants");
      setGrants(Array.isArray(data.grants) ? (data.grants as GrantView[]) : []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load grants.");
    }
  }, []);

  useEffect(() => {
    void loadGrants();
  }, [loadGrants]);

  async function grant() {
    setBusy("grant");
    setError(null);
    setNotice(null);
    try {
      const expiresAt =
        expiry === "none"
          ? undefined
          : new Date(Date.now() + (expiry === "24h" ? 24 : expiry === "7d" ? 7 * 24 : 30 * 24) * 60 * 60_000).toISOString();
      const data = await callApi("/api/admin/space-grants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          [gKind]: gTarget.trim(),
          spaceSlug: spaceSlug.trim(),
          ...(expiresAt ? { expiresAt } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        }),
      });
      const g = data.grant as GrantView | undefined;
      setNotice(
        data.created === false
          ? `That member already holds an active grant for ${g?.spaceSlug ?? spaceSlug} — the existing grant stands.`
          : `Granted ${g?.spaceSlug ?? spaceSlug} to member ${g?.memberId ?? gTarget.trim()}${g?.expiresAt ? ` until ${fmtDateTime(g.expiresAt)}` : " (no expiry)"}.`,
      );
      await loadGrants();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Grant failed.");
    } finally {
      setBusy(null);
    }
  }

  async function revoke(grantId: string) {
    setBusy(`revoke:${grantId}`);
    setError(null);
    setNotice(null);
    try {
      await callApi("/api/admin/space-grants/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grantId }),
      });
      setNotice("Grant revoked — it stops entitling immediately; the row stays on record.");
      await loadGrants();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revoke failed.");
    } finally {
      setBusy(null);
    }
  }

  async function lookup() {
    setBusy("detail");
    setError(null);
    setDetail(null);
    try {
      const data = await callApi(
        `/api/admin/space-grants/detail?${new URLSearchParams({ [dKind]: dTarget.trim() }).toString()}`,
      );
      const candidate = data as unknown as MemberDetail;
      if (!candidate || typeof candidate !== "object" || !candidate.entitlements || !Array.isArray(candidate.recentJobs)) {
        throw new Error("The engine answered in an unexpected shape — nothing was changed. Try again, or check the member id.");
      }
      setDetail(candidate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Member detail failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Space access — grants &amp; member detail</CardTitle>
        <p className="text-sm text-muted-foreground">
          Give a member a Space without a Whop purchase (comps, testers, founding members, support fixes). The
          grant lives on the engine and the Spaces gateway honors it; a 24-hour grant is the Free Space of the
          Day mechanic. Credits below are engine credits, never dollars.
        </p>
      </CardHeader>
      <CardContent className="space-y-8">
        {error && (
          <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="rounded-md border bg-muted/40 px-4 py-3 text-sm">
            {notice}
          </div>
        )}

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (busy !== "grant" && gTarget.trim() && spaceSlug.trim()) void grant();
          }}
        >
          <h3 className="text-sm font-semibold">Grant a Space</h3>
          <TargetFields kind={gKind} setKind={setGKind} value={gTarget} setValue={setGTarget} idPrefix="grant" />
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Space slug
              <Input
                className="mt-1 w-56 normal-case tracking-normal"
                value={spaceSlug}
                onChange={(e) => setSpaceSlug(e.target.value)}
                list="space-slug-options"
                autoComplete="off"
              />
              <datalist id="space-slug-options">
                <option value="listing-pull" />
              </datalist>
            </label>
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Expiry
              <select
                aria-label="Grant expiry"
                className="ml-2 block rounded-md border bg-background px-2 py-2 text-sm normal-case tracking-normal"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value as typeof expiry)}
              >
                {EXPIRY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-48 flex-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Note (optional)
              <Input
                className="mt-1 normal-case tracking-normal"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="comp, tester, support fix…"
                autoComplete="off"
              />
            </label>
          </div>
          <Button type="submit" disabled={busy === "grant" || !gTarget.trim() || !spaceSlug.trim()}>
            {busy === "grant" ? "Granting…" : "Grant access"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Only Spaces in the engine manifest can be granted — the engine refuses an unknown slug and says what
            exists. An already-active grant for the same member + Space is returned instead of stacking a second.
          </p>
        </form>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Grants on record {grants ? `(${grants.length})` : ""}</h3>
          {grants === null ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : grants.length === 0 ? (
            <p className="text-sm text-muted-foreground">No grants on record.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Member</th>
                    <th className="py-2 pr-3 font-medium">Space</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 font-medium">Granted</th>
                    <th className="py-2 pr-3 font-medium">Expires</th>
                    <th className="py-2 pr-3 font-medium">Note</th>
                    <th className="py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {grants.map((g) => (
                    <tr key={g.id} className="border-b align-top last:border-0">
                      <td className="py-2 pr-3 font-mono text-xs">{g.memberId}</td>
                      <td className="py-2 pr-3">{g.spaceSlug}</td>
                      <td className="py-2 pr-3">
                        {g.status}
                        <span className="block text-xs text-muted-foreground">by {g.grantedBy}</span>
                        {g.revokedBy ? <span className="block text-xs text-muted-foreground">revoked by {g.revokedBy}</span> : null}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{fmtDateTime(g.createdAt)}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{g.expiresAt ? fmtDateTime(g.expiresAt) : "never"}</td>
                      <td className="py-2 pr-3">{g.note ?? "—"}</td>
                      <td className="py-2">
                        {g.active ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy === `revoke:${g.id}`}
                            onClick={() => void revoke(g.id)}
                          >
                            {busy === `revoke:${g.id}` ? "Revoking…" : "Revoke"}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form
          className="space-y-3 border-t pt-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (busy !== "detail" && dTarget.trim()) void lookup();
          }}
        >
          <h3 className="text-sm font-semibold">Member access detail</h3>
          <TargetFields kind={dKind} setKind={setDKind} value={dTarget} setValue={setDTarget} idPrefix="detail" />
          <Button type="submit" disabled={busy === "detail" || !dTarget.trim()}>
            {busy === "detail" ? "Looking up…" : "Look up access"}
          </Button>
        </form>

        {detail && (
          <div className="space-y-4 text-sm">
            {!detail.found && (
              <p className="text-muted-foreground">
                No engine record for this member yet (no bot, no key, no grants, no Space runs) — the identity
                below is all the engine could resolve.
              </p>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="font-medium">Member id</dt>
              <dd className="font-mono text-xs">{detail.memberId}</dd>
              <dt className="font-medium">Telegram id</dt>
              <dd>{detail.telegramId ?? "—"}</dd>
              <dt className="font-medium">Whop email</dt>
              <dd>{detail.whopEmail ?? "—"}</dd>
              <dt className="font-medium">Name</dt>
              <dd>{detail.displayName ?? detail.username ?? "—"}</dd>
              <dt className="font-medium">Engine credits</dt>
              <dd>{detail.credits === null ? "Unavailable" : detail.credits === -1 ? "Unlimited (-1)" : detail.credits}</dd>
              <dt className="font-medium">Space runs</dt>
              <dd>
                {detail.spaceRuns.total} total · {detail.spaceRuns.done} done · {detail.spaceRuns.failed} failed
              </dd>
              <dt className="font-medium">Space spend</dt>
              <dd>
                {detail.spaceCreditTotals.netCredits} credits net ({detail.spaceCreditTotals.spentCredits} spent,{" "}
                {detail.spaceCreditTotals.refundedCredits} refunded, {detail.spaceCreditTotals.charges} charges)
              </dd>
            </dl>
            <div>
              <h4 className="mb-1 font-medium">Spaces held, by source</h4>
              <ul className="space-y-0.5">
                <li>Free: {detail.entitlements.free.join(", ") || "none"}</li>
                <li>Whop purchase: {detail.entitlements.whop.join(", ") || "none"}</li>
                <li>Admin grant: {detail.entitlements.grant.join(", ") || "none"}</li>
              </ul>
            </div>
            <div>
              <h4 className="mb-1 font-medium">Recent Space jobs ({detail.recentJobs.length})</h4>
              {detail.recentJobs.length === 0 ? (
                <p className="text-muted-foreground">None.</p>
              ) : (
                <ul className="space-y-0.5">
                  {detail.recentJobs.map((j) => (
                    <li key={j.id}>
                      {j.space ?? "unknown space"}
                      {j.action ? ` / ${j.action}` : ""} · {j.status} ·{" "}
                      {j.chargedCredits === null ? "unmetered" : `${j.chargedCredits} credits`}
                      {j.refunded ? " (refunded)" : ""} · {fmtDateTime(j.createdAt)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
