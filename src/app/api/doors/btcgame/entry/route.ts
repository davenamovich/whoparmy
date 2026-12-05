import { enterBtcgamePrizeDrawing } from "@/lib/doors/btcgame";
import { btcError, btcJson, btcOptions } from "@/lib/doors/btcgame-route";

const submissions = new Map<string, number[]>();

export async function POST(req: Request) {
  try {
    let body: { sessionId?: unknown; name?: unknown; contact?: unknown };
    try { body = await req.json(); } catch { return btcJson(req, { error: "bad_json" }, 400); }
    const key = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const now = Date.now();
    const recent = (submissions.get(key) || []).filter((timestamp) => now - timestamp < 60 * 60 * 1000);
    if (recent.length >= 30) return btcJson(req, { error: "rate_limited" }, 429);
    recent.push(now); submissions.set(key, recent);
    // Process-local soft limit; the finished-session gate is the real control.
    return btcJson(req, await enterBtcgamePrizeDrawing(body.sessionId, body.name, body.contact));
  } catch (err) { return btcError(req, err); }
}
export function OPTIONS(req: Request) { return btcOptions(req); }
