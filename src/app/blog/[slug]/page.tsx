import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BLOG_AUTHOR, BLOG_POSTS, SITE_URL, faqPairs, getPost } from "@/lib/blog-posts";
import { BLOG_CSS, BlogFooter, Crumbs, PostBody, jsonLdScript } from "@/components/blog/blog-view";

export function generateStaticParams() {
  return BLOG_POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  return {
    title: `${post.title} — Plunder & Riffle`,
    description: post.description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.description,
      url: `/blog/${post.slug}`,
      type: "article",
      publishedTime: post.datePublished,
      authors: [BLOG_AUTHOR],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const url = `${SITE_URL}/blog/${post.slug}`;

  const postingLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: post.datePublished,
    dateModified: post.datePublished,
    author: { "@type": "Person", name: BLOG_AUTHOR },
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
  const crumbsLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
      { "@type": "ListItem", position: 3, name: post.title, item: url },
    ],
  };
  const faqLd =
    post.slug === "faq"
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqPairs().map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }
      : null;

  return (
    <div className="blog">
      <style>{BLOG_CSS}</style>
      {jsonLdScript(postingLd)}
      {jsonLdScript(crumbsLd)}
      {faqLd ? jsonLdScript(faqLd) : null}
      <header className="hero">
        <div className="wrap">
          <p className="brand">Plunder &amp; Riffle — Blog</p>
          <h1>{post.title}</h1>
          <p className="lede">{post.description}</p>
        </div>
      </header>
      <Crumbs
        trail={[
          { name: "Home", href: "/" },
          { name: "Blog", href: "/blog" },
          { name: post.title, href: `/blog/${post.slug}` },
        ]}
      />
      <main>
        <article className="wrap">
          <p className="meta">
            By {BLOG_AUTHOR} · Published{" "}
            <time dateTime={post.datePublished}>{post.datePublished}</time>
          </p>
          <PostBody post={post} />
        </article>
      </main>
      <BlogFooter />
    </div>
  );
}
