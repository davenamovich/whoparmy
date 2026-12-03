import { NextRequest, NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import {
  findCreationForAccess,
  getCreationPainting,
  type CreationAccess,
} from "@/lib/closing-frame-creation-server";

export const runtime = "nodejs";

/**
 * GET /api/closing-frame/creations/<id>/download — serves the
 * saved painting file itself: the exact bytes the render drain
 * wrote back from the Closing Frame Space, never a re-render or a
 * placeholder. Same access rule as the status route (owner,
 * email-matched member, or the creation's access token).
 *
 * Default disposition is inline so the page can show the painting
 * in an <img>; ?download=1 makes it an attachment with a filename.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const access: CreationAccess = {
      token: req.nextUrl.searchParams.get("token") ?? req.headers.get("x-creation-token"),
    };
    try {
      const user = await getWhopUser();
      access.userId = user.id;
      access.userEmail = user.email;
    } catch (err) {
      if (!(err instanceof UnauthorizedError)) throw err;
    }

    const row = await findCreationForAccess(id, access);
    if (!row) return NextResponse.json({ error: "Creation not found" }, { status: 404 });

    const painting = await getCreationPainting(id);
    if (!painting) {
      return NextResponse.json({ error: "That painting is not ready yet" }, { status: 409 });
    }

    const download = req.nextUrl.searchParams.get("download") === "1";
    const ext = painting.mime === "image/png" ? "png" : painting.mime === "image/webp" ? "webp" : "jpg";
    return new NextResponse(new Uint8Array(painting.data), {
      status: 200,
      headers: {
        "Content-Type": painting.mime,
        "Content-Length": String(painting.data.length),
        "Content-Disposition": download
          ? `attachment; filename="closing-frame-${id}.${ext}"`
          : `inline; filename="closing-frame-${id}.${ext}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not serve that painting" },
      { status: 500 },
    );
  }
}
