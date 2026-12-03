import { permanentRedirect } from "next/navigation";

/**
 * /salarium — the old DH Media offer page. DH Media now has its referral page at /dhmedia (same
 * template as the other referral pages). Kept as a permanent redirect because the bot and older
 * posts link here; the full query string (incl. ?ref=) carries through.
 */
export const dynamic = "force-dynamic";

export default async function SalariumPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (Array.isArray(value)) {
      for (const item of value) qs.append(key, item);
    } else if (value !== undefined) {
      qs.set(key, value);
    }
  }
  const query = qs.toString();
  permanentRedirect(query ? `/dhmedia?${query}` : "/dhmedia");
}
