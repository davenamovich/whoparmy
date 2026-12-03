import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/blog-posts";
import { BLOG_CSS, BlogFooter, Crumbs, jsonLdScript } from "@/components/blog/blog-view";

/**
 * /blog/amazon — the MEMEazon category page. MEMEazon surfaces on this
 * site link here ("Explore"); until this build the path 404'd. This is
 * an honest category/index page: it explains what MEMEazon is and
 * points at the live MEMEazon pages. It fabricates no articles —
 * generated review pieces live on the MEMEazon pages themselves.
 */
export const metadata: Metadata = {
  title: "MEMEazon & Amazon — Plunder & Riffle Blog",
  description:
    "MEMEazon is the Amazon corner of the Plunder & Riffle engine: product memes, generated reviews, and Amazon finds, made by Muse. This category page points at the live MEMEazon pages on this site.",
  alternates: { canonical: "/blog/amazon" },
  openGraph: {
    title: "MEMEazon & Amazon — Plunder & Riffle Blog",
    description:
      "What MEMEazon is and where its live pages are: product memes, generated reviews, and Amazon finds from the Plunder & Riffle engine.",
    url: "/blog/amazon",
    type: "website",
  },
};

const crumbsLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
    { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
    { "@type": "ListItem", position: 3, name: "MEMEazon & Amazon", item: `${SITE_URL}/blog/amazon` },
  ],
};

export default function BlogAmazonPage() {
  return (
    <div className="blog">
      <style>{BLOG_CSS}</style>
      {jsonLdScript(crumbsLd)}
      <header className="hero">
        <div className="wrap">
          <p className="brand">Plunder &amp; Riffle — Blog</p>
          <h1>MEMEazon &amp; Amazon</h1>
          <p className="lede">
            The Amazon corner of the engine: product memes, generated reviews, and finds —
            made by Muse, running on Plunder &amp; Riffle.
          </p>
        </div>
      </header>
      <Crumbs
        trail={[
          { name: "Home", href: "/" },
          { name: "Blog", href: "/blog" },
          { name: "MEMEazon & Amazon", href: "/blog/amazon" },
        ]}
      />
      <main>
        <div className="wrap">
          <p className="answer">
            MEMEazon is the Amazon program inside Plunder &amp; Riffle: Muse turns Amazon
            products into memes, review-style pieces, and shareable finds, and every buy link
            carries the house Amazon Associates tag (plunderandrif-20). The live MEMEazon
            pages — the reel, the generated reviews, and the founding ladder — are at{" "}
            <Link href="/memeazon">/memeazon</Link>; the Amazon bridge page is at{" "}
            <Link href="/amazon">/amazon</Link>.
          </p>
          <section aria-label="Where the MEMEazon content lives">
            <h2>Where does the MEMEazon content live?</h2>
            <ul>
              <li>
                <Link href="/memeazon">MEMEazon</Link> — the live page: the reel, generated
                articles and reviews, live generations, and the founding ladder.
              </li>
              <li>
                <Link href="/amazon">Amazon bridge page</Link> — the short way in, which
                hands you to the MEMEazon bot with your referral carried through.
              </li>
              <li>
                <Link href="/offers/temu">Temu bridge page</Link> and the rest of the{" "}
                <Link href="/offers">offer bridge pages</Link> — the other shopping offers
                Muse can send someone, one click to copy from Mission Control.
              </li>
            </ul>
            <p>
              This category page exists so the blog has a real home for the Amazon program.
              Individual review pieces are generated on the MEMEazon pages themselves; this
              page does not reprint or invent any.
            </p>
          </section>
        </div>
      </main>
      <BlogFooter />
    </div>
  );
}
