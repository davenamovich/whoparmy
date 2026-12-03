/**
 * The site nav on the light campaign pages. Same destinations as the homepage
 * header, plus the two sections on the page itself.
 */
const LINKS = [
  { href: "/#team", label: "Your Team" },
  { href: "/#agent", label: "Business Agents" },
  { href: "/#opportunity", label: "The Opportunity" },
  { href: "#how", label: "How it works" },
  { href: "#questions", label: "Questions" },
] as const;

const CSS = `
.bl-nav .bl-wrap{height:auto;min-height:52px;flex-wrap:wrap;padding-top:8px;padding-bottom:8px}
.bl-nav-links{flex-wrap:wrap;justify-content:flex-end;row-gap:0}
`;

export function CampaignNav() {
  return (
    <header className="bl-nav">
      <style>{CSS}</style>
      <div className="bl-wrap">
        <a className="bl-brand" href="/" aria-label="Plunder & Riffle home">
          Plunder &amp; Riffle
        </a>
        <nav className="bl-nav-links" aria-label="Site">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
