/**
 * Run `fn` for a job that has just been claimed (QUEUED → RUNNING).
 * If `fn` throws before the job's own settlement code has run,
 * `onStranded` is called exactly once so the caller can settle the job
 * (FAILED + refund) instead of leaving it RUNNING. Errors thrown by
 * `onStranded` itself are swallowed after logging — settlement is
 * best-effort here; recoverStrandedJobs remains the backstop.
 */
export async function withClaimGuard<T>(
  fn: () => Promise<T>,
  onStranded: (err: unknown) => Promise<void>,
  log: (msg: string, err: unknown) => void = (m, e) => console.error(m, e),
): Promise<T | undefined> {
  try {
    return await fn();
  } catch (err) {
    log("[agents] claimed job failed before settlement", err);
    try {
      await onStranded(err);
    } catch (settlementError) {
      console.error("[agents] claimed job settlement failed", settlementError);
    }
    return undefined;
  }
}
