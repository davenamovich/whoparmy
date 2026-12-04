"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { giftInviteNote, giftInviteUrl, MUSE_APP_STORE_URL, MUSE_GOOGLE_PLAY_URL } from "@/lib/gift-invite-core";

interface GiftInvite {
  id: string;
  code: string;
  recipientName: string;
  recipientEmail: string | null;
  tier: string;
  tokenCap: number;
  keyName: string;
  accountLabel: string;
  status: string;
  notes: string | null;
  spaceSlug: string | null;
  acceptedAt: string | null;
  expiresAt: string | null;
  destinationPath: string | null;
  createdAt: string;
}

/** The free Space every invite includes by default — Thank You
 *  Engine (Dave, 2026-12-03 00:39 ET; was Super Muse Studios). */
const DEFAULT_SPACE_SLUG = "thank-you-engine";

const STATUSES = ["draft", "ready", "accepted", "handed_over", "exhausted", "revoked"] as const;
const inputCls =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

/**
 * Gift invites (Dave, 2026-11-27) — operator-only panel on /admin for
 * the Starimg token gift lane (NOT LAUNCHED). Create draft invites for
 * a named recipient + tier, recording the serving Starimg sub-key by
 * NAME + account label only — a raw key value is never entered or
 * stored here. Renders nothing unless the operator-gated API answers.
 */
export function GiftInvitesPanel() {
  const [invites, setInvites] = useState<GiftInvite[] | null>(null);
  const [form, setForm] = useState({ recipientName: "", recipientEmail: "", tier: "1m", keyName: "", accountLabel: "", notes: "", spaceSlug: DEFAULT_SPACE_SLUG, destinationPath: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [museCode, setMuseCode] = useState<{ code: string | null } | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  // The operator's own Muse invite code, resolved by the same endpoint
  // the /build Step-0 card uses (referrer-first, house fallback). Never
  // hardcoded here; a null code renders the fallback state below.
  useEffect(() => {
    void fetch("/api/build-agent/muse-invite", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { code?: string | null }) => setMuseCode({ code: d.code ?? null }))
      .catch(() => setMuseCode({ code: null }));
  }, []);

  async function copyMuseCode() {
    if (!museCode?.code) return;
    try {
      await navigator.clipboard.writeText(museCode.code);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    } catch {
      setError("Copy failed — select the code manually.");
    }
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/gift-invites");
      if (!res.ok) return;
      const data = (await res.json()) as { invites: GiftInvite[] };
      setInvites(data.invites);
    } catch {
      /* operator-gated: stay invisible on any failure */
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (invites === null) return null;

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/gift-invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, recipientEmail: form.recipientEmail || undefined, notes: form.notes || undefined, spaceSlug: form.spaceSlug.trim() || undefined, destinationPath: form.destinationPath.trim() || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
      setForm({ recipientName: "", recipientEmail: "", tier: "1m", keyName: "", accountLabel: "", notes: "", spaceSlug: DEFAULT_SPACE_SLUG, destinationPath: "" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(id: string, status: string) {
    setError(null);
    try {
      const res = await fetch(`/api/admin/gift-invites/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error(`Status update failed (${res.status})`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function copyLink(invite: GiftInvite) {
    try {
      await navigator.clipboard.writeText(giftInviteUrl(invite.code));
      setCopied(`link-${invite.id}`);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError("Copy failed — select the link manually.");
    }
  }

  async function copyNote(invite: GiftInvite) {
    try {
      await navigator.clipboard.writeText(giftInviteNote(invite, museCode?.code));
      setCopied(invite.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError("Copy failed — select the code manually.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gift invites — Starimg token lane</CardTitle>
        <p className="text-sm text-muted-foreground">
          Draft invites for named recipients: 1M or 10M Starimg tokens for builds in their Muse. Creating an
          invite creates its temp page — the public /gift/&lt;code&gt; page carrying the inviter&apos;s own Muse
          code, <strong>expiring 24 hours after creation</strong>. The serving
          sub-key is recorded by <strong>name + account only</strong> — a raw key value is never entered or stored
          here; it lives in the Starimg cabinet and is saved by the recipient&apos;s own Muse at handover. Nothing
          on this panel sends or grants anything. (Members can also create their own invites — theirs carry no
          tokens or key assignment; token gifts stay operator-only here.)
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Get Muse — the front door every recipient needs first (Dave,
            2026-12-02): official download links + the operator's Muse
            invite code as a one-tap copy. Muse only accepts a code in
            the first 48 hours after a recipient joins, so the code goes
            out WITH the invite, never after it. */}
        <div className="rounded-md border p-3 text-sm space-y-2">
          <p className="font-semibold">Get Muse — send this with every invite</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <a className="underline" href={MUSE_APP_STORE_URL} target="_blank" rel="noreferrer">Download on the App Store</a>
            <a className="underline" href={MUSE_GOOGLE_PLAY_URL} target="_blank" rel="noreferrer">Get it on Google Play</a>
            <a className="underline" href="https://muse.ai" target="_blank" rel="noreferrer">Use muse.ai on a computer</a>
          </p>
          {museCode === null ? (
            <p className="text-muted-foreground">Loading your Muse invite code…</p>
          ) : museCode.code ? (
            <div className="flex flex-wrap items-center gap-2">
              <span>Your Muse code:</span>
              <button
                type="button"
                onClick={copyMuseCode}
                aria-label="Copy your Muse invite code"
                className="rounded-md border px-3 py-1.5 font-mono font-bold tracking-widest hover:bg-muted"
              >
                {museCode.code} · {codeCopied ? "Copied" : "Tap to copy"}
              </button>
              <span className="text-muted-foreground">Recipient redeems it in Muse: Settings → Redeem token — within 48 hours of signing up.</span>
            </div>
          ) : (
            <p className="text-muted-foreground">
              No Muse code resolved for your account — save your Muse invite code on your engine record first; recipients can also use the code on the Muse invite page.
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input className={inputCls} placeholder="Recipient name" value={form.recipientName}
            onChange={(e) => setForm({ ...form, recipientName: e.target.value })} />
          <input className={inputCls} placeholder="Recipient email (optional)" value={form.recipientEmail}
            onChange={(e) => setForm({ ...form, recipientEmail: e.target.value })} />
          <select className={inputCls} value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })}>
            <option value="1m">1M tokens — trial build</option>
            <option value="10m">10M tokens — full build program</option>
          </select>
          <input className={inputCls} placeholder="Starimg sub-key NAME (reference only)" value={form.keyName}
            onChange={(e) => setForm({ ...form, keyName: e.target.value })} />
          <input className={inputCls} placeholder="Account label (e.g. Muse-email Starimg account)" value={form.accountLabel}
            onChange={(e) => setForm({ ...form, accountLabel: e.target.value })} />
          <input className={inputCls} placeholder="Notes (optional)" value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <input className={inputCls} placeholder="Free Space included — slug (clear for none)" value={form.spaceSlug}
            onChange={(e) => setForm({ ...form, spaceSlug: e.target.value })} />
          <input className={inputCls} placeholder="Destination P&R page (optional, e.g. /kits or a plunderandriffle.com URL)" value={form.destinationPath}
            onChange={(e) => setForm({ ...form, destinationPath: e.target.value })} />
        </div>
        <p className="text-sm text-muted-foreground">
          The free Space is recorded on the invite and named in the handover note; the entitlement itself is
          granted at handover (Muse runs grant_space_access for the recipient) — this panel grants nothing.
          Operator comp: <span className="font-mono">realtor-muse-factory</span> (the $999 Realtor Muse Factory)
          may be included here — this panel is the ONLY invite lane that can include it; member-created invites
          refuse it, and it never appears in the member Space picker.
        </p>
        <Button onClick={create} disabled={busy}>{busy ? "Creating…" : "Create draft invite"}</Button>
        {error && <p className="text-sm text-destructive">{error}</p>}

        {invites.length === 0 ? (
          <p className="text-sm text-muted-foreground">No gift invites yet.</p>
        ) : (
          <ul className="space-y-3">
            {invites.map((inv) => (
              <li key={inv.id} className="rounded-md border p-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong>{inv.recipientName}</strong>
                  <span className="text-muted-foreground">
                    {inv.tokenCap.toLocaleString("en-US")} tokens · {inv.status} · {new Date(inv.createdAt).toLocaleDateString("en-US")}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">
                  Code <code>{inv.code}</code>
                  {inv.recipientEmail ? ` · ${inv.recipientEmail}` : ""} · Key: {inv.keyName} on {inv.accountLabel}
                  {inv.spaceSlug ? ` · Includes free Space: ${inv.spaceSlug}` : ""}
                  {inv.destinationPath ? ` · Points to: ${inv.destinationPath}` : ""}
                  {inv.acceptedAt ? ` · Accepted ${new Date(inv.acceptedAt).toLocaleString("en-US")}` : ""}
                  {inv.notes ? ` · ${inv.notes}` : ""}
                </p>
                <p className="mt-1 text-muted-foreground">
                  Temp page:{" "}
                  <a className="underline" href={giftInviteUrl(inv.code)} target="_blank" rel="noreferrer">
                    {giftInviteUrl(inv.code)}
                  </a>{" "}
                  ·{" "}
                  {inv.expiresAt
                    ? `expires in 24h — ${new Date(inv.expiresAt).toLocaleString("en-US")}`
                    : "legacy invite — no expiry"}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => copyLink(inv)}>
                    {copied === `link-${inv.id}` ? "Copied" : "Copy temp-page link"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => copyNote(inv)}>
                    {copied === inv.id ? "Copied" : "Copy invite note"}
                  </Button>
                  {STATUSES.filter((s) => s !== inv.status).map((s) => (
                    <Button key={s} size="sm" variant="ghost" onClick={() => setStatus(inv.id, s)}>
                      Mark {s.replace("_", " ")}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
