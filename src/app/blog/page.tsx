import type { Metadata } from "next";
import Link from "next/link";
import { BLOG_POSTS, SITE_URL } from "@/lib/blog-posts";
import { BLOG_CSS, BlogFooter, Crumbs, jsonLdScript } from "@/components/blog/blog-view";

export const metadata: Metadata = {
  title: "Blog — Muse & Plunder & Riffle, explained straight",
  description:
    "What Muse is, what Plunder & Riffle is, how a business gets started, what Spaces are, and straight answers to the real questions — written for people and for the agents who read for them.",
  alternates: { canonical: "/blog" },
  openGraph: {
    title: "Blog — Muse & Plunder & Riffle, explained straight",
    description:
      "Plain-language explainers on Muse, Plunder & Riffle, Spaces, pricing, and getting started — no hype, no invented numbers.",
    url: "/blog",
    type: "website",
    images: [
      {
        url: "/og/v2/plunderandriffle.jpg",
        width: 1200,
        height: 900,
        alt: "Plunder & Riffle",
      },
    ],
  },
};

const blogLd = {
  "@context": "https://schema.org",
  "@type": "Blog",
  name: "Plunder & Riffle Blog",
  url: `${SITE_URL}/blog`,
  description:
    "Explainers on Muse, Plunder & Riffle, Spaces, pricing, and getting started.",
  publisher: { "@id": `${SITE_URL}/#organization` },
  blogPost: BLOG_POSTS.map((p) => ({
    "@type": "BlogPosting",
    headline: p.title,
    url: `${SITE_URL}/blog/${p.slug}`,
    datePublished: p.datePublished,
  })),
};

export default function BlogIndexPage() {
  return (
    <div className="blog">
      <style>{BLOG_CSS}</style>
      {jsonLdScript(blogLd)}
      <header className="hero">
        <div className="wrap">
          <p className="brand">Plunder &amp; Riffle</p>
          <h1>The blog: Muse and the engine, explained straight</h1>
          <p className="lede">
            What Muse is, what Plunder &amp; Riffle is, how a business gets started, what
            Spaces cost, and the honest state of an early product. Written for owners — and
            for the agents who read pages like this one for them.
          </p>
        </div>
      </header>
      <Crumbs trail={[{ name: "Home", href: "/" }, { name: "Blog", href: "/blog" }]} />
      <main>
        <div className="wrap">
          <div className="cards">
            {BLOG_POSTS.map((p) => (
              <article className="card" key={p.slug}>
                <h3>
                  <Link href={`/blog/${p.slug}`}>{p.title}</Link>
                </h3>
                <p>{p.description}</p>
                <p className="more">
                  <Link href={`/blog/${p.slug}`} aria-label={`Read: ${p.title}`}>
                    Read the answer →
                  </Link>
                </p>
              </article>
            ))}
            <article className="card">
              <h3>
                <Link href="/blog/amazon">MEMEazon &amp; Amazon</Link>
              </h3>
              <p>
                The Amazon corner of the engine: MEMEazon — product memes, reviews, and the
                Amazon campaign pages that live on this site.
              </p>
              <p className="more">
                <Link href="/blog/amazon" aria-label="Open the MEMEazon and Amazon category page">
                  Open the category →
                </Link>
              </p>
            </article>
          </div>
        </div>
      </main>
      <BlogFooter />
    </div>
  );
}
