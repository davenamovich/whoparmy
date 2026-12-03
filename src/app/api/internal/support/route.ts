import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const runtime = "nodejs";

/**
 * The house side of the Support Desk (Dave, 2026-11-30).
 *
 * GET  /api/internal/support            → open tickets, newest first
 * GET  /api/internal/support?status=all → every recent ticket
 * POST /api/internal/support { code, reply }   → answer a ticket
 * POST /api/internal/support { code, status: "closed" } → close it
 *
 * Guarded by SUPPORT_DESK_SECRET (header x-support-secret), the same
 * internal-route pattern as the free-day flip. The executor that works
 * this queue reads the secret from the service's own environment —
 * it is never in a ticket, a chat, or a file.
 */

function authorized(req: NextRequest): boolean {
  const secret = Buffer.from(process.env.SUPPORT_DESK_SECRET ?? "");
  const supplied = Buffer.from(req.headers.get("x-support-secret") ?? "");
  return secret.length > 0 && supplied.length === secret.length && timingSafeEqual(supplied, secret);
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const status = req.nextUrl.searchParams.get("status") ?? "open";
  const tickets = await db.supportTicket.findMany({
    where: status === "all" ? {} : { status },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { user: { select: { id: true, name: true, whopUsername: true, email: true } } },
  });
  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { code?: unknown; reply?: unknown; status?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!code) return NextResponse.json({ error: "code is required" }, { status: 400 });
  const ticket = await db.supportTicket.findUnique({ where: { code } });
  if (!ticket) return NextResponse.json({ error: `No ticket ${code}` }, { status: 404 });

  const reply = typeof body?.reply === "string" ? body.reply.trim().slice(0, 8000) : "";
  const status = typeof body?.status === "string" ? body.status : "";
  if (reply) {
    const updated = await db.supportTicket.update({
      where: { code },
      data: { reply, status: "answered", repliedAt: new Date() },
    });
    return NextResponse.json({ ticket: updated });
  }
  if (status === "closed" || status === "open") {
    const updated = await db.supportTicket.update({ where: { code }, data: { status } });
    return NextResponse.json({ ticket: updated });
  }
  return NextResponse.json({ error: "Nothing to do: pass a reply or a status." }, { status: 400 });
}
