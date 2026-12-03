import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { KIT_PRODUCTS } from "@/lib/kit-gate";
import { resolveKitAccessForUser } from "@/lib/kit-gate-server";

export const runtime = "nodejs";

const CONTENT_TYPES: Record<string, string> = {
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".json": "application/json",
};

/**
 * GET /api/kits/[slug]/files/[...path] — gated kit download. Files live
 * OUTSIDE public/ (kit-files/<slug>/ in the repo) and are streamed only
 * when the member's gate state is invited or purchased. Everyone else
 * gets the state, not the file.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string; path: string[] }> },
) {
  const { slug, path: segments } = await params;
  if (!KIT_PRODUCTS[slug]) return NextResponse.json({ error: "Unknown kit" }, { status: 404 });

  let user;
  try {
    user = await getWhopUser();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Sign in required", state: "signed-out" }, { status: 401 });
    }
    throw err;
  }

  const resolved = await resolveKitAccessForUser(user, slug);
  if (!resolved || (resolved.state !== "invited" && resolved.state !== "purchased")) {
    return NextResponse.json({ error: "This kit is not on your record yet", state: resolved?.state ?? "purchase" }, { status: 403 });
  }

  const rel = segments.join("/");
  if (rel.includes("..") || path.isAbsolute(rel)) {
    return NextResponse.json({ error: "Bad path" }, { status: 400 });
  }
  const filePath = path.join(process.cwd(), "kit-files", slug, rel);
  let data: Buffer;
  try {
    data = await readFile(filePath);
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
  const type = CONTENT_TYPES[path.extname(rel).toLowerCase()] ?? "application/octet-stream";
  return new NextResponse(new Uint8Array(data), {
    headers: { "Content-Type": type, "Cache-Control": "private, no-store" },
  });
}
