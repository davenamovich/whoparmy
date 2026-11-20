const PUBLIC_API_PREFIXES = [
  "/api/auth/",
  "/api/whop/webhook",
  "/api/whop/status",
  "/api/bridge/exchange",
  "/api/bridge/mcp",
  "/api/bridge/partners",
  "/api/bridge/rotator/go",
  "/api/clips/worker/",
  "/api/telegram/webhook/",
  "/api/telegram/pair/verify",
  "/api/showcase",
  "/api/trends/ingest",
  "/api/panel/runner",
  "/api/doors/pickaphone",
  "/api/doors/btcgame",
];

export function isPublicApiPath(path: string): boolean {
  return PUBLIC_API_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export function apiFloorDecision(
  path: string,
  options: { fallbackAllowed: boolean; hasSessionCookie: boolean },
): "allow" | "block" {
  if (
    path.startsWith("/api/") &&
    !options.fallbackAllowed &&
    !isPublicApiPath(path) &&
    !options.hasSessionCookie
  ) {
    return "block";
  }
  return "allow";
}
