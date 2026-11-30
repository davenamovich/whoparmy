/**
 * Support diagnosis for member agents (Dave, 2026-11-30).
 *
 * The customer-service layer reads the member's OWN record — the same
 * bridge account view the Connect page shows — and turns it into a
 * plain-language diagnosis with the fix split three ways: what the
 * agent can do itself, what only the member can tap, and what only the
 * house can change. Pure functions over a facts snapshot: no I/O, no
 * key values anywhere (the snapshot carries saved/not-saved flags and
 * prices only), so this is testable in the repo's node:test style.
 *
 * Standing rules baked in:
 * - New accounts connect through the bridge. A member's agent never
 *   needs, and must never be handed, a raw P&R API key.
 * - Support never asks for, accepts, or repeats a key value.
 */

export interface SupportByokFacts {
  saved: {
    links: boolean;
    llm: boolean;
    giphy: boolean;
    fish: boolean;
    herenow: boolean;
    renderer: boolean;
  };
  mp4QuoteCredits: number | null;
}

export interface SupportFacts {
  /** The member's account is linked to an engine credit account. */
  connected: boolean;
  botPlan: string | null;
  credits: number | null;
  /** The bridge scope of the calling connection (week, connected, clips…). */
  scope: string;
  /** The calling connection's token is live. */
  activeToken: boolean;
  byok: SupportByokFacts | null;
  /** The problem as the agent described it, if it gave one. */
  problem?: string | null;
}

export type SupportOwner = "agent" | "member" | "house";

export interface SupportFinding {
  title: string;
  detail: string;
  owner: SupportOwner;
}

export interface SupportDiagnosis {
  summary: string;
  findings: SupportFinding[];
  text: string;
}

const KEY_LABELS: Record<keyof SupportByokFacts["saved"], string> = {
  llm: "LLM key",
  giphy: "Giphy key",
  fish: "Fish voice key",
  links: "offer links",
  herenow: "here.now publishing",
  renderer: "render worker",
};

function savedList(byok: SupportByokFacts): string {
  const saved = (Object.keys(KEY_LABELS) as Array<keyof SupportByokFacts["saved"]>)
    .filter((k) => byok.saved[k])
    .map((k) => KEY_LABELS[k]);
  return saved.length ? saved.join(", ") : "none";
}

export function diagnoseSupport(facts: SupportFacts): SupportDiagnosis {
  const findings: SupportFinding[] = [];
  const problem = (facts.problem ?? "").toLowerCase();

  if (!facts.connected) {
    findings.push({
      title: "Account not linked",
      detail:
        "This member's Whop account is not linked to a Plunder & Riffle credit account, so no engine record can be read and nothing can generate. The member signs in with Whop at https://whop.plunderandriffle.com/bridge-code — that sign-in is what links the account.",
      owner: "member",
    });
  }

  if (/read-only|mcp:read|scope/.test(problem)) {
    findings.push({
      title: "Key is read-only",
      detail:
        "A save was refused because the engine key on this record is set to read-only (mcp:read) in the Hub key panel. No agent-side step can change a key's scopes. The house adds mcp:write to that key in the Hub; after that, re-run the save. File a support_report so the house has the record in front of it.",
      owner: "house",
    });
  }

  if (/401|403|unauthori[sz]ed|invalid key|rejected/.test(problem)) {
    findings.push({
      title: "A saved key is being rejected",
      detail:
        "One of the saved provider keys is answering 401/403 — it is wrong, revoked, or out of credit on the provider's side. Have the member re-enter that one key through your secure entry card, save it again with save_my_key, then verify with ONE minimal live call before generating. Never ask the member to paste a key in chat.",
      owner: "agent",
    });
  }

  if (/api key|direct(ly)? (to|connect)|bot\.plunderandriffle/.test(problem)) {
    findings.push({
      title: "Wrong door — use the bridge",
      detail:
        "New accounts connect through the bridge, not with a raw P&R API key — the permanent connection is retired for new accounts. The member gets a pairing code at https://whop.plunderandriffle.com/bridge-code and the agent connects to the bridge MCP at https://whop.plunderandriffle.com/api/bridge/mcp with its bridge token. The member's engine key stays server-side and is never handed to an agent.",
      owner: "agent",
    });
  }

  if (facts.connected && facts.byok === null) {
    findings.push({
      title: "BYOK state could not be read",
      detail:
        "The unlock check on the member's record did not answer, so saved/not-saved state is unknown right now. Retry support_diagnose once; if it still cannot read, file a support_report and the house will check the record directly.",
      owner: "house",
    });
  }

  const byok = facts.byok;
  if (facts.connected && byok) {
    if (!byok.saved.llm) {
      findings.push({
        title: "No LLM key saved — generation runs at list prices",
        detail:
          "Without the member's own LLM key on the record, writing runs on the house route and bills list credits. Fix: the member enters their LLM key (Starimg, OpenRouter, or their own provider) through your secure entry card and you save it with save_my_key under provider \"llm\" (a Starimg key goes under \"starimg\" if the setup gave it its own slot — follow the setup prompt). Verify with one minimal call, then tell the member generation now runs on their key.",
        owner: "agent",
      });
    }
    if (!byok.saved.renderer) {
      findings.push({
        title: `No render worker saved — MP4s quote ${byok.mp4QuoteCredits ?? 25} credits`,
        detail:
          "An MP4 costs 25 credits on house servers and 1 credit on the member's own render worker. Fix: finish the Agent37/render-worker unlock from the setup prompt and save it; the quote in check_my_unlock drops to 1 when it lands.",
        owner: "agent",
      });
    }
    if (!byok.saved.giphy) {
      findings.push({
        title: "No Giphy key saved",
        detail:
          "Animated backgrounds and GIF search run on the member's own Giphy key. Fix: the member enters their Giphy API key through your secure entry card and you save it with save_my_key.",
        owner: "agent",
      });
    }
    if (!byok.saved.fish) {
      findings.push({
        title: "No Fish key saved",
        detail:
          "Voice and narration run on the member's own Fish Audio key. Fix: the member enters their Fish key through your secure entry card and you save it with save_my_key.",
        owner: "agent",
      });
    }
  }

  if (facts.connected && typeof facts.credits === "number" && facts.credits >= 0 && facts.credits < 10) {
    findings.push({
      title: `Balance is low (${facts.credits} credits)`,
      detail:
        "The member's balance is the limit — generation stops when it runs out. The member can top up, or wait for the monthly free-credit grant. Quote exact costs and wait for the member's go before any spend, as always.",
      owner: "member",
    });
  }

  if (!facts.activeToken) {
    findings.push({
      title: "This connection's token is not live",
      detail:
        "The bridge token behind this connection is expired or revoked. The member generates a fresh pairing code at https://whop.plunderandriffle.com/bridge-code and the agent exchanges it for a new token.",
      owner: "member",
    });
  }

  const summary = !facts.connected
    ? "Account not linked — nothing on the engine record can be read yet."
    : byok
      ? `Record read: plan ${facts.botPlan ?? "unknown"}, ${facts.credits === -1 ? "unlimited" : `${facts.credits ?? "?"} credits`}, MP4 quote ${byok.mp4QuoteCredits ?? "?"} credits. Saved: ${savedList(byok)}.`
      : `Record read: plan ${facts.botPlan ?? "unknown"}, ${facts.credits === -1 ? "unlimited" : `${facts.credits ?? "?"} credits`}. BYOK state unknown.`;

  const sections: Array<{ owner: SupportOwner; heading: string }> = [
    { owner: "agent", heading: "You (the agent) can fix" },
    { owner: "member", heading: "Your member needs to tap" },
    { owner: "house", heading: "The house needs to fix" },
  ];
  const lines: string[] = [summary, ""];
  if (findings.length === 0) {
    lines.push(
      "No known problem matches this record — it reads healthy. If something is still failing, file support_report with the exact error wording (never a key value) and the house will work it with you.",
    );
  } else {
    for (const { owner, heading } of sections) {
      const owned = findings.filter((f) => f.owner === owner);
      if (!owned.length) continue;
      lines.push(`${heading}:`);
      for (const f of owned) lines.push(`- ${f.title}: ${f.detail}`);
      lines.push("");
    }
    lines.push(
      "Still stuck after the steps above? Call support_report with what you tried — the ticket carries this record snapshot to the house automatically. Never send a key value to support, in a report or anywhere else.",
    );
  }

  return { summary, findings, text: lines.join("\n").trim() };
}

/** The diagnostics snapshot attached to a ticket: flags and prices only. */
export function supportSnapshot(facts: SupportFacts): Record<string, unknown> {
  return {
    connected: facts.connected,
    botPlan: facts.botPlan,
    credits: facts.credits,
    scope: facts.scope,
    activeToken: facts.activeToken,
    byok: facts.byok
      ? { saved: facts.byok.saved, mp4QuoteCredits: facts.byok.mp4QuoteCredits }
      : null,
  };
}
