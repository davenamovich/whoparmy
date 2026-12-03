import { randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { getBridgeAccountView } from "@/lib/muse-bridge";
import { diagnoseSupport, supportSnapshot, type SupportFacts } from "@/lib/support-diagnose";

/** MCP tool shape served on the bridge (defined here since the clips
 *  tool family that originally carried these types was retired in the
 *  2026-11-30 lean reset). */
export interface McpToolDef {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

/**
 * The Support Desk tool family (Dave, 2026-11-30): the customer-service
 * agent member agents reach when something is wrong. Served in two
 * places from this one implementation:
 * - on the Muse bridge (/api/bridge/mcp), next to the engine tools;
 * - as a formal standalone MCP connection at /api/support/mcp, which a
 *   member's agent adds once with its bridge token.
 *
 * All three tools are free and read/report-only: no spend, no
 * publishing, no account changes. A ticket's diagnostics snapshot is
 * assembled server-side from the member's own record (saved/not-saved
 * flags and prices only) — a key or token value never enters a ticket,
 * and a report that appears to contain one is refused.
 */

export const SUPPORT_TOOLS: McpToolDef[] = [
  {
    name: "support_diagnose",
    description:
      "Run this FIRST when anything about the member's Plunder & Riffle connection or generation is wrong. It reads the member's own record (plan, credits, which unlock keys are saved, the live MP4 quote) and returns a plain-language diagnosis with the fix split into: what you can fix, what your member must tap, and what the house must fix. Free. Pass the exact error wording in `problem` when you have it — never a key value.",
    inputSchema: {
      type: "object",
      properties: {
        problem: { type: "string", description: "What went wrong, with the exact error wording if there is one. Never include a key or token value." },
      },
    },
  },
  {
    name: "support_report",
    description:
      "File a support ticket with the house after support_diagnose. The ticket automatically carries a snapshot of the member's record state (saved/not-saved flags and prices — never key values), so describe the problem and what you already tried. You get a ticket code to quote to your member. Free.",
    inputSchema: {
      type: "object",
      properties: {
        problem: { type: "string", description: "The problem and what you already tried. Never include a key or token value." },
      },
      required: ["problem"],
    },
  },
  {
    name: "support_reply_check",
    description:
      "Check the house's answers to this member's support tickets. Pass a ticket `code` for one ticket, or nothing for the latest few. Free.",
    inputSchema: {
      type: "object",
      properties: {
        code: { type: "string", description: "A ticket code from support_report, e.g. SUP-AB12CD." },
      },
    },
  },
];

const SUPPORT_TOOL_NAMES = new Set(SUPPORT_TOOLS.map((t) => t.name));

export function isSupportTool(name: string): boolean {
  return SUPPORT_TOOL_NAMES.has(name);
}

type Args = Record<string, unknown>;

function text(value: string, isError = false): ToolResult {
  return { content: [{ type: "text", text: value }], ...(isError ? { isError: true } : {}) };
}

/** Looks like a credential value: refuse the report, tell the agent to rotate and re-file clean. */
const CREDENTIAL_SHAPE = /(sk-[A-Za-z0-9_-]{16,}|pru_[A-Za-z0-9_-]{10,}|prk_[A-Za-z0-9_-]{10,}|prb_[A-Za-z0-9_-]{10,}|Bearer\s+[A-Za-z0-9._-]{16,}|api[_-]?key\s*[:=]\s*\S{12,})/i;

async function factsFor(user: User, scope: string, tokenId: string | undefined, problem?: string | null): Promise<SupportFacts> {
  const view = await getBridgeAccountView(user);
  return {
    connected: view.connected,
    botPlan: view.botPlan ?? null,
    credits: view.credits,
    scope,
    activeToken: tokenId ? view.tokens.some((t) => t.id === tokenId && t.active) : view.tokens.some((t) => t.active),
    byok: view.byok ? { saved: view.byok.saved, mp4QuoteCredits: view.byok.mp4QuoteCredits } : null,
    problem: problem ?? null,
  };
}

function ticketCode(): string {
  return `SUP-${randomBytes(4).toString("hex").toUpperCase()}`;
}

async function diagnose(user: User, scope: string, tokenId: string | undefined, args: Args): Promise<ToolResult> {
  const problem = typeof args.problem === "string" ? args.problem.slice(0, 2000) : null;
  if (problem && CREDENTIAL_SHAPE.test(problem)) {
    return text(
      "That problem text looks like it contains a key or token value, so nothing was read or saved. Support never takes key values. Re-run support_diagnose with the error wording only — and if a real key value was shared anywhere, treat it as exposed: rotate it and save the new one instead.",
      true,
    );
  }
  const facts = await factsFor(user, scope, tokenId, problem);
  return text(diagnoseSupport(facts).text);
}

async function report(user: User, scope: string, tokenId: string | undefined, args: Args): Promise<ToolResult> {
  const problem = typeof args.problem === "string" ? args.problem.trim().slice(0, 4000) : "";
  if (!problem) return text("support_report needs `problem`: what went wrong and what you already tried.", true);
  if (CREDENTIAL_SHAPE.test(problem)) {
    return text(
      "That report looks like it contains a key or token value, so it was NOT filed. Support never takes key values. If a real key value was shared anywhere, treat it as exposed: rotate it, save the new one, and re-file the report with the error wording only.",
      true,
    );
  }
  const facts = await factsFor(user, scope, tokenId, problem);
  const diagnosis = diagnoseSupport(facts);
  const ticket = await db.supportTicket.create({
    data: {
      userId: user.id,
      code: ticketCode(),
      problem,
      diagnostics: JSON.stringify({ snapshot: supportSnapshot(facts), autoDiagnosis: diagnosis.findings }),
      status: "open",
    },
  });
  return text(
    [
      `Ticket filed: ${ticket.code}. The house works this queue and answers on the ticket — check back with support_reply_check (pass code "${ticket.code}"). Tell your member: "I've filed it with P&R support as ${ticket.code} and I'll bring you the answer."`,
      "",
      "The automatic diagnosis for this record right now:",
      diagnosis.text,
    ].join("\n"),
  );
}

async function replyCheck(user: User, args: Args): Promise<ToolResult> {
  const code = typeof args.code === "string" ? args.code.trim().toUpperCase() : "";
  const tickets = code
    ? await db.supportTicket.findMany({ where: { userId: user.id, code }, take: 1 })
    : await db.supportTicket.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 5 });
  if (!tickets.length) {
    return text(code ? `No ticket ${code} exists on this member's record.` : "No support tickets on this member's record yet.");
  }
  const lines = tickets.map((t) => {
    const head = `${t.code} · ${t.status} · filed ${t.createdAt.toISOString().slice(0, 10)} · "${t.problem.slice(0, 120)}"`;
    return t.reply ? `${head}\nHouse answer: ${t.reply}` : `${head}\nNo house answer yet — the ticket is ${t.status}.`;
  });
  return text(lines.join("\n\n"));
}

export async function callSupportTool(
  user: User,
  name: string,
  args: Args = {},
  scope = "week",
  tokenId?: string,
): Promise<ToolResult> {
  try {
    switch (name) {
      case "support_diagnose":
        return await diagnose(user, scope, tokenId, args);
      case "support_report":
        return await report(user, scope, tokenId, args);
      case "support_reply_check":
        return await replyCheck(user, args);
      default:
        return text(`Unknown support tool: ${name}`, true);
    }
  } catch (err) {
    return text(`Support hit a problem of its own: ${err instanceof Error ? err.message : "unknown error"}. Nothing was charged. Try once more; if it repeats, tell your member the support desk itself is having trouble.`, true);
  }
}
