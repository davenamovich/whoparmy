import { CAMPAIGN_CSS } from "@/components/campaign/campaign-theme";

/**
 * The single footer on campaign pages (/before). It replaces the root dark footer there
 * (site-footer.tsx hands off to it) and carries the same disclosures, in /before's look.
 */
export function CampaignFooter() {
  return (
    <footer className="pr-light cj-foot">
      <style>{CAMPAIGN_CSS}</style>
      <div className="cj-foot-in">
        <div className="cj-foot-row">
          <span>© {new Date().getFullYear()} Plunder &amp; Riffle</span>
          <nav aria-label="Footer">
            <a href="/">Home</a>
            <a href="/wall">The Wall</a>
            <a href="/terms">Terms</a>
            <a href="/privacy">Privacy</a>
          </nav>
        </div>
        <p>
          Plunder &amp; Riffle is a publishing tool. It does not promise income, reach, followers,
          or results. Examples show what the engine makes, not what any post will do.
        </p>
        <p>
          Income Disclosure: Results shown are examples only and do not guarantee future earnings.
          Individual results vary. Affiliate Disclosure: We participate in affiliate programs (Whop,
          Fish Audio, DH Media, etc.) and may earn commissions at no extra cost to you.
        </p>
      </div>
    </footer>
  );
}
