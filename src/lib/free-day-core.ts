export const FREE_DAY_SOURCE = "free_day";
export const FREE_DAY_BILLBOARD = "town-free-day";

export function isExcludedFreeDaySpace(...names: Array<string | null>) {
  return names.some((name) => name?.toLowerCase().replace(/[^a-z0-9]/g, "").includes("seniormoveplanner"));
}

export function pickFreeDaySpace<T extends { id: string; slug: string }>(spaces: T[], lastFeatured: Map<string, string>, date: string): T | undefined {
  const last = (space: T) => lastFeatured.get(space.id) ?? "";
  const ordered = [...spaces].sort((left, right) => {
    if (last(left) !== last(right)) return last(left) < last(right) ? -1 : 1;
    return left.slug < right.slug ? -1 : left.slug === right.slug ? 0 : 1;
  });
  if (!ordered.length) return undefined;
  const oldest = ordered.filter((space) => last(space) === last(ordered[0]));
  const dayNumber = Date.parse(`${date}T00:00:00Z`) / 86_400_000;
  return oldest[((dayNumber % oldest.length) + oldest.length) % oldest.length];
}

export function freeDayClaimKey(mode: string, spaceId: string, date: string) {
  return mode === "HOUSE" ? `space:${spaceId}` : `visit:${spaceId}:${date}`;
}

export function freeDayTickerEvent(row: { name: string; createdAt: Date }, kind: string) {
  const text = kind === "HOUSE" ? `Free Plot opened: ${row.name}`
    : kind === "HANDOUT" ? `Handout opened: ${row.name}`
    : kind === "VISIT" ? `Handout visit booked: ${row.name}`
    : kind === "CREDIT" ? `Free Day already-owned claim recorded: ${row.name}`
    : `Free-Day kit claimed: ${row.name}`;
  return { ts: row.createdAt, kind: "free_day", text };
}

const ET_TZ = "America/New_York";

export function etDateStringFrom(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ET_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Add n days to an ET yyyy-mm-dd date string (pure calendar math). */
export function addDaysToEtDate(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + n * 86400000);
  const yy = t.getUTCFullYear();
  const mm = String(t.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(t.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * The UTC instant of an ET wall-clock time on an ET date, correcting
 * for the offset in force that day (EST vs EDT).
 */
export function etWallTimeToUtc(dateStr: string, hour: number, minute: number): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = Date.UTC(y, m - 1, d, hour, minute);
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: ET_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const v = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
    const represented = Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second);
    guess += target - represented;
  }
  return new Date(guess);
}

/** UTC instant the ET day ends (the next ET midnight). */
export function etDayEndsAt(dateStr: string): string {
  return etWallTimeToUtc(addDaysToEtDate(dateStr, 1), 0, 0).toISOString();
}
