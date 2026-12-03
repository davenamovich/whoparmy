import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicOffer } from "@/lib/offers-api";

/**
 * /offer/<slug> — where a campaign link lands.
 *
 * The data is the brain's: `GET /api/offers/:slug` serves only `active` offers, and
 * the links in it are the same `offerLinks` the launchpad and the customer hub
 * print. Draft, paused and stopped offers are a 404, so a guessed slug cannot
 * surface an offer that is not live.
 *
 * Nothing here promises an income. A recorded commission is shown as a referral
 * payout, and only when the offer actually has one.
 */
export const metadata: Metadata = {
  title: "Offer | Plunder & Riffle",
  description: "An offer from Plunder & Riffle.",
};

export default async function OfferPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const res = await getPublicOffer(slug);
  if (!res.success || !res.offer) notFound();
  const offer = res.offer;
  const { links } = offer;
  const cta = links.telegram ?? links.landing;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-start gap-6 bg-background px-5 py-10 text-foreground sm:justify-center sm:gap-8 sm:py-16">
      <header className="space-y-3">
        {offer.brand ? (
          <p className="font-mono text-[10px] font-bold uppercase tracking-[.14em] text-muted-foreground">
            {offer.brand}
          </p>
        ) : null}
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{offer.name}</h1>
        {offer.tagline ? (
          <p className="max-w-xl text-base text-muted-foreground">{offer.tagline}</p>
        ) : null}
      </header>

      {offer.commission ? (
        <div className="rounded-xl border border-border bg-card/60 px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[.12em] text-muted-foreground">
            Referral payout
          </p>
          <p className="mt-1 text-sm font-bold">{offer.commission}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {cta ? (
          <a
            href={cta}
            className="rounded-full bg-primary px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-primary-foreground"
          >
            {links.telegram ? "Open in Telegram" : "Open the offer"}
          </a>
        ) : (
          <p className="text-sm text-muted-foreground">
            This offer has no link yet — the operator has not connected one.
          </p>
        )}
        {links.share ? (
          <a
            href={links.share}
            className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground underline decoration-border underline-offset-4"
          >
            Copyable link
          </a>
        ) : null}
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Plunder &amp; Riffle builds the creative; the offer itself belongs to{" "}
        {offer.brand || "the operator"}. Nothing here is a promise of earnings.
      </p>
    </main>
  );
}
