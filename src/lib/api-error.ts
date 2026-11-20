/**
 * Map a caught error to a client-safe API response.
 * UnauthorizedError, BridgeError, DoorsError, BtcgameError, PickaphoneError,
 * and other verified domain errors carry user-facing messages and numeric
 * statuses. Everything else is logged and replaced with the route fallback.
 */
export function apiError(
  err: unknown,
  fallback: string,
  opts?: { defaultStatus?: number; log?: (err: unknown) => void },
): { error: string; status: number } {
  if (err instanceof Error && typeof (err as Error & { status?: unknown }).status === "number") {
    const status = (err as Error & { status: number }).status;
    if (status >= 400 && status <= 599) return { error: err.message, status };
  }
  (opts?.log ?? console.error)(err);
  return { error: fallback, status: opts?.defaultStatus ?? 500 };
}
