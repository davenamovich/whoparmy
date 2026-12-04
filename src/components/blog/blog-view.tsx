import Link from "next/link";
import type { BlogBlock, BlogPost } from "@/lib/blog-posts";

/**
 * Shared blog chrome — same Design Engine pattern as /kits and the
 * offer splash pages: Ink hero, Paper body, Archivo display type,
 * Inter body, amber CTA. Semantic landmarks (header / nav / main /
 * footer), one h1 per page, h2 per section — the WCAG basics the
 * finish gate checks.
 */
export const BLOG_CSS = `
:root{--ink:#101418;--paper:#F6F7F9;--steel:#5B6770;--amber:#E8A33D;--teal:#147D7A;--teal-dark:#0F5F5C;--border:#D9DEE3;--border-dark:#262D33;--surface:#FFFFFF;--surface-dark:#171D23;--steel-on-dark:#A7B0B8}
.blog{margin:0;font-family:var(--font-inter),Inter,system-ui,sans-serif;font-size:16px;line-height:1.55;color:var(--ink);background:var(--paper)}
.blog h1,.blog h2,.blog h3{font-family:var(--font-archivo),Archivo,system-ui,sans-serif;line-height:1.08;margin:0}
.blog a{color:var(--teal-dark)}
.blog a:focus-visible{outline:3px solid var(--teal);outline-offset:2px}
.blog .wrap{max-width:880px;margin:0 auto;padding:0 24px}
.blog header.hero{background:var(--ink);color:var(--paper);padding:56px 0 40px}
.blog header.hero .brand{font-family:var(--font-archivo),Archivo,system-ui,sans-serif;font-weight:800;letter-spacing:.02em;font-size:15px;text-transform:uppercase;color:var(--amber);margin-bottom:20px}
.blog header.hero h1{font-size:44px;font-weight:800;max-width:24ch}
.blog header.hero p.lede{font-size:19px;color:var(--steel-on-dark);max-width:65ch;margin:16px 0 0}
.blog nav.crumbs{background:var(--ink);color:var(--steel-on-dark);padding:0 0 20px;font-size:14px}
.blog nav.crumbs ol{list-style:none;display:flex;gap:8px;margin:0;padding:0;flex-wrap:wrap}
.blog nav.crumbs a{color:var(--amber)}
.blog main{padding:40px 0 56px}
.blog .answer{background:var(--surface);border:1px solid var(--border);border-left:4px solid var(--amber);border-radius:10px;padding:20px 24px;font-size:18px;margin-bottom:40px}
.blog section{margin-bottom:36px}
.blog h2{font-size:27px;margin-bottom:12px}
.blog p{margin:0 0 12px;max-width:70ch}
.blog ul{margin:0 0 12px;padding-left:22px;max-width:70ch}
.blog li{margin-bottom:8px}
.blog table{border-collapse:collapse;width:100%;margin:0 0 16px;background:var(--surface);font-size:15px}
.blog th,.blog td{border:1px solid var(--border);padding:10px 12px;text-align:left;vertical-align:top}
.blog th{font-family:var(--font-archivo),Archivo,system-ui,sans-serif;background:var(--paper)}
.blog .meta{font-size:14px;color:var(--steel);margin-bottom:24px}
.blog .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}
.blog .card{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:22px;display:flex;flex-direction:column}
.blog .card h3{font-size:20px;margin-bottom:8px}
.blog .card p{font-size:15px}
.blog .card .more{margin-top:auto;padding-top:12px;font-weight:600}
.blog .btn{display:inline-block;background:var(--amber);color:var(--ink);font-weight:600;text-decoration:none;border-radius:8px;padding:12px 20px;margin-top:8px}
.blog footer{background:var(--ink);color:var(--steel-on-dark);padding:32px 0}
.blog footer a{color:var(--amber)}
.blog footer nav ul{list-style:none;display:flex;gap:20px;flex-wrap:wrap;margin:0;padding:0}
@media (max-width:640px){.blog header.hero h1{font-size:31px}.blog h2{font-size:23px}}
`;

export function BlogFooter() {
  return (
    <footer>
      <div className="wrap">
        <nav aria-label="Blog footer">
          <ul>
            <li><Link href="/blog">Blog</Link></li>
            <li><Link href="/for-agents">For Agents</Link></li>
            <li><Link href="/spaces">Spaces</Link></li>
            <li><Link href="/offers">Offers</Link></li>
            <li><Link href="/bridge-code">Connect your Muse</Link></li>
            <li><Link href="/">Plunder &amp; Riffle home</Link></li>
          </ul>
        </nav>
        <p style={{ marginTop: 16, fontSize: 14 }}>
          Plunder &amp; Riffle is the engine. Muse is the workhouse that runs on it. Whop is the front door.
        </p>
      </div>
    </footer>
  );
}

export function Crumbs({ trail }: { trail: { name: string; href: string }[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <div className="wrap">
        <ol>
          {trail.map((c, i) => (
            <li key={c.href}>
              {i > 0 && <span aria-hidden="true"> / </span>}
              {i === trail.length - 1 ? (
                <span aria-current="page">{c.name}</span>
              ) : (
                <Link href={c.href}>{c.name}</Link>
              )}
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

export function Block({ block }: { block: BlogBlock }) {
  if (block.kind === "p") return <p>{block.text}</p>;
  if (block.kind === "list")
    return (
      <ul>
        {block.items.map((item) => (
          <li key={item.slice(0, 48)}>{item}</li>
        ))}
      </ul>
    );
  return (
    <table>
      <thead>
        <tr>
          {block.head.map((h) => (
            <th key={h} scope="col">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {block.rows.map((row) => (
          <tr key={row.join("|").slice(0, 48)}>
            {row.map((cell, i) =>
              i === 0 ? (
                <th key={cell.slice(0, 32)} scope="row">{cell}</th>
              ) : (
                <td key={cell.slice(0, 32)}>{cell}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PostBody({ post }: { post: BlogPost }) {
  return (
    <>
      <p className="answer">{post.answer}</p>
      {post.sections.map((s) => (
        <section key={s.heading} aria-label={s.heading}>
          <h2>{s.heading}</h2>
          {s.blocks.map((b, i) => (
            <Block key={i} block={b} />
          ))}
        </section>
      ))}
    </>
  );
}

export function jsonLdScript(data: unknown) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
