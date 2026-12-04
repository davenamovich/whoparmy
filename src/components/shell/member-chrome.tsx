"use client";

import { useEffect, useState } from "react";
import { HOME_HREF, LOGIN_HREF, navAuthLinks } from "@/lib/home-default";

type SessionLike = { connected?: boolean; admin?: boolean } | null;
type BridgeAccount = { connected?: boolean; error?: string | null; errorCode?: string | null };

interface SessionState {
  /** True once the session read has settled (either way). */
  loaded: boolean;
  /** A REAL signed session resolved — never the anonymous operator fallback. */
  connected: boolean;
  /** The session endpoint's operator lock (designated Whop login). */
  admin: boolean;
}

function useSessionState(): SessionState {
  const [state, setState] = useState<SessionState>({ loaded: false, connected: false, admin: false });
  useEffect(() => {
    let live = true;
    void fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((s: SessionLike) => {
        if (live) setState({ loaded: true, connected: Boolean(s?.connected), admin: Boolean(s?.admin) });
      })
      .catch(() => {
        if (live) setState({ loaded: true, connected: false, admin: false });
      });
    return () => {
      live = false;
    };
  }, []);
  return state;
}

function useConnected(): boolean {
  return useSessionState().connected;
}

/**
 * The Admin door (Dave, 2026-12-02) — rendered ONLY for a real
 * designated-operator session: the session endpoint's `admin` lock
 * AND `connected` (a real signed session — the anonymous operator
 * fallback reports connected=false, so it can never light this up).
 * Members and anonymous visitors get nothing at all, not a disabled
 * link. /admin itself enforces the same rule server-side (404).
 */
export function AdminNavLink() {
  const { connected, admin } = useSessionState();
  if (!connected || !admin) return null;
  return (
    <a className="text-muted-foreground transition-colors hover:text-foreground" href="/admin">
      Admin
    </a>
  );
}

/**
 * The Log in button (Dave, 2026-12-02) — for logged-out visitors
 * only, wired to the existing Whop sign-in route. Renders nothing
 * until the session read settles, and nothing at all once a user is
 * signed in (their Welcome pill / Disconnect stands instead).
 */
export function LoginNavLink({ href = LOGIN_HREF }: { href?: string }) {
  const session = useSessionState();
  if (!navAuthLinks(session).showLogin) return null;
  return (
    <a
      href={href}
      className="rounded-full border border-border px-4 py-1.5 font-semibold text-foreground transition-colors hover:bg-muted"
    >
      Log in
    </a>
  );
}

const NAV = [
  { href: HOME_HREF, label: "Home" },
  { href: "/#outcomes", label: "Outcomes" },
  { href: "/bridge-code", label: "My agent" },
  { href: "/memory-graph", label: "Memory graph" },
];

/** The header's member links — connected members only. */
export function MemberNavLinks() {
  const connected = useConnected();
  const [setupIncomplete, setSetupIncomplete] = useState(false);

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
