"use client";

import { useEffect, useRef, useState } from "react";
import { permanentAgentBrief } from "@/lib/bridge-agent-brief";

type SessionLike = { connected?: boolean } | null;
type BridgeAccount = { connected?: boolean; error?: string | null; errorCode?: string | null };

function useConnected(): boolean {
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    let live = true;
    void fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((s: SessionLike) => {
        if (live) setConnected(Boolean(s?.connected));
      })
      .catch(() => {
        if (live) setConnected(false);
      });
    return () => {
      live = false;
    };
  }, []);
  return connected;
}

const NAV = [
  { href: "/#outcomes", label: "Outcomes" },
  { href: "/bridge-code", label: "My agent" },
];

/** The header's member links — connected members only. */
export function MemberNavLinks() {
  const connected = useConnected();
  const [setupIncomplete, setSetupIncomplete] = useState(false);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [status, setStatus] = useState<{ active: boolean; createdAt: string | null } | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimBusy, setClaimBusy] = useState(false);
  const [brief, setBrief] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const tokenPanelRef = useRef<HTMLDivElement>(null);
  const tokenButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!connected) return;
    const request = new AbortController();
    void fetch("/api/bridge/account", { cache: "no-store", signal: request.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data: { account?: BridgeAccount } | null) => {
        const account = data?.account;
        if (request.signal.aborted || account?.connected !== false) return;
        if (account.errorCode === "NO_WHOP_ID" || (!account.errorCode && !account.error)) {
          setSetupIncomplete(true);
        }
      })
      .catch(() => {});
    return () => request.abort();
  }, [connected]);

  useEffect(() => {
    if (!tokenOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!tokenPanelRef.current?.contains(event.target as Node) && !tokenButtonRef.current?.contains(event.target as Node)) {
        setTokenOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setTokenOpen(false);
        tokenButtonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [tokenOpen]);

  const toggleTokenPanel = () => {
    const opening = !tokenOpen;
    setTokenOpen(opening);
    if (!opening || status || statusLoading) return;
    setStatusLoading(true);
    setError(null);
    void fetch("/api/bridge/update-token", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not read token status.");
        setStatus(await response.json() as { active: boolean; createdAt: string | null });
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not read token status."))
      .finally(() => setStatusLoading(false));
  };

  const createTokenBrief = async () => {
    setClaimBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/bridge/key-claim", { method: "POST" });
      const json = await response.json() as { code?: string; token?: string; error?: string };
      if (!response.ok || !json.code || !json.token) throw new Error(json.error || "Could not create your bridge token.");
      setBrief(permanentAgentBrief(json.code, json.token));
      setCopied(false);
      const statusResponse = await fetch("/api/bridge/update-token", { cache: "no-store" });
      if (statusResponse.ok) setStatus(await statusResponse.json() as { active: boolean; createdAt: string | null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your bridge token.");
    } finally {
      setClaimBusy(false);
    }
  };

  const copyBrief = async () => {
    if (!brief) return;
    try {
      await navigator.clipboard.writeText(brief);
      setCopied(true);
    } catch {
      setError("Your browser could not copy this text.");
    }
  };

  if (!connected) return null;
  const links = setupIncomplete ? [...NAV, { href: "/build", label: "Continue setup" }] : NAV;
  return (
    <>
      {links.map((item) => (
        <a
          key={item.href}
          className="text-muted-foreground transition-colors hover:text-foreground"
          href={item.href}
        >
          {item.label}
        </a>
      ))}
      <div className="relative" ref={tokenPanelRef}>
        <button
          ref={tokenButtonRef}
          type="button"
          className="text-muted-foreground transition-colors hover:text-foreground"
          aria-expanded={tokenOpen}
          aria-controls="member-bridge-token-panel"
          onClick={toggleTokenPanel}
        >Bridge token</button>
        {tokenOpen && <div id="member-bridge-token-panel" role="region" aria-label="Bridge token" className="absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-md border border-border bg-card p-4 text-sm text-foreground shadow-lg">
          {statusLoading && <p className="text-muted-foreground">Checking token status…</p>}
          {!statusLoading && !status && !error && <p className="text-muted-foreground">Checking token status…</p>}
          {!statusLoading && status && !status.active && !brief && <div className="space-y-3">
            <p>Your permanent bridge token lets your agent reconnect without a new code.</p>
            <button type="button" onClick={createTokenBrief} disabled={claimBusy} className="rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground disabled:opacity-50">{claimBusy ? "Creating…" : "Create my bridge token"}</button>
          </div>}
          {!statusLoading && status?.active && !brief && <div className="space-y-3">
            <p>{status.createdAt ? `Token active since ${new Date(status.createdAt).toLocaleDateString()}` : "Token active"}</p>
            <button type="button" onClick={createTokenBrief} disabled={claimBusy} className="rounded-md border border-border px-3 py-2 font-medium disabled:opacity-50">{claimBusy ? "Loading…" : "Show agent brief"}</button>
          </div>}
          {brief && <div className="space-y-2">
            <textarea aria-label="Permanent bridge token agent brief" readOnly value={brief} className="max-h-48 min-h-32 w-full resize-y overflow-auto rounded-md border border-border bg-background p-2 font-mono text-xs" />
            <button type="button" onClick={copyBrief} className="rounded-md border border-border px-3 py-2 font-medium">{copied ? "Copied" : "Copy brief"}</button>
          </div>}
          {error && <p role="status" className="mt-2 text-xs text-amber-600">{error}</p>}
          <a href="/bridge-code" className="mt-3 block border-t border-border pt-3 text-muted-foreground hover:text-foreground">Open the full agent page →</a>
        </div>}
      </div>
    </>
  );
}

const FOOTER_COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Explore",
    links: [
      { href: "/#outcomes", label: "Outcomes" },
      { href: "/#how-it-works", label: "How it works" },
    ],
  },
  {
    title: "Start",
    links: [
      { href: "/build", label: "Start your agent" },
      { href: "/bridge-code", label: "My agent" },
      { href: "/api/auth/whop", label: "Connect" },
    ],
  },
];

/** The footer's member link columns — connected members only. */
export function MemberFooterColumns() {
  const connected = useConnected();
  if (!connected) return null;
  return (
    <>
      {FOOTER_COLUMNS.map((col) => (
        <nav key={col.title} aria-label={col.title}>
          <p className="font-semibold text-foreground">{col.title}</p>
          <ul className="mt-3 space-y-2">
            {col.links.map((link) => (
              <li key={link.href + link.label}>
                <a className="transition-colors hover:text-foreground" href={link.href}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </>
  );
}
