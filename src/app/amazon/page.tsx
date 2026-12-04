import { redirect } from "next/navigation";

/**
 * /amazon — shortcut straight to the Memeazon Telegram bot.
 *
 * Short, memorable link for posts and bios (plunderandriffle.com/amazon).
 * A ?start= payload (or ?ref=) is forwarded as the bot's deep-link start
 * parameter so attribution survives the hop. The product-review pages live
 * at /blog/amazon and the sales page at /memeazon.
 */
const BOT_URL = process.env.NEXT_PUBLIC_MEMEAZON_BOT_URL || "https://t.me/TheMEMEazonbot";

export default async function AmazonPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string | string[]; ref?: string | string[] }>;
}) {
  const search = await searchParams;
  const start = [search.start, search.ref].find(
    (v): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v),
  );
  redirect(start ? `${BOT_URL}?start=${encodeURIComponent(start)}` : BOT_URL);
}
