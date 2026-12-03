/**
 * The campaign look: /call → /before → next step. Taken from /before's landing
 * (before-landing.tsx), which is the reference Dave picked (2026-10-31): a light
 * neutral canvas, near-black type, muted grey secondary text, one restrained
 * orange accent, Inter, pill controls and generous space.
 *
 * Scope a page with `className="pr-light"`; the tokens and the shared controls
 * below live under it. The orange is for dots, rings and focus only: on white it
 * is too light for text.
 */
export const CAMPAIGN_CSS = `
.pr-light{--ink:#1d1d1f;--ink2:#424245;--mute:#6e6e73;--line:#d2d2d7;--soft:#f5f5f7;--bg:#fbfbfd;--brand:#f7931a;
  --ok:#248a3d;--err:#d70015;--ring:0 0 0 4px rgba(247,147,26,.22);
  --font:Inter,-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  background:var(--bg);color:var(--ink);font-family:var(--font);-webkit-font-smoothing:antialiased;
  /* the site root is dark: without this the scrollbar and form controls stay dark on light pages */
  color-scheme:light}
.pr-light *{box-sizing:border-box}

/* buttons: one primary per view, the rest quiet */
.pr-light .cj-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:14px 24px;
  border:0;border-radius:999px;background:var(--ink);color:#fff;font:600 16px/1.2 var(--font);text-decoration:none;cursor:pointer;
  transition:background .2s,transform .2s}
.pr-light .cj-btn:hover{background:#000}
.pr-light .cj-btn:active{transform:scale(.98)}
.pr-light .cj-btn-quiet{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:10px 18px;
  border:1px solid var(--line);border-radius:999px;background:#fff;color:var(--ink);font:500 15px/1.2 var(--font);text-decoration:none;cursor:pointer}
.pr-light .cj-btn-quiet:hover{border-color:var(--ink)}
.pr-light .cj-btn:disabled,.pr-light .cj-btn-quiet:disabled{opacity:.45;cursor:default}
.pr-light .cj-link{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;background:none;border:0;color:var(--ink2);
  font:500 14px var(--font);text-decoration:underline;text-underline-offset:3px;text-decoration-color:#c7c7cc;cursor:pointer}
.pr-light .cj-link:hover{color:var(--ink)}
.pr-light :is(a,button,select,input,textarea):focus-visible{outline:2px solid var(--ink);outline-offset:3px;box-shadow:var(--ring)}
.pr-light .cj-fine{font-size:12px;line-height:1.5;color:var(--mute)}

/* the one footer on campaign pages */
.cj-foot{border-top:1px solid rgba(0,0,0,.08);background:var(--bg);color:var(--mute);font-size:12px;line-height:1.55}
.cj-foot-in{max-width:1080px;margin:0 auto;padding:22px 16px 30px;display:grid;gap:12px}
@media (min-width:640px){.cj-foot-in{padding:22px 28px 30px}}
.cj-foot-row{display:flex;flex-wrap:wrap;gap:6px 18px;justify-content:space-between;align-items:center}
.cj-foot nav{display:flex;flex-wrap:wrap;gap:4px 18px}
.cj-foot a{color:var(--mute);text-decoration:none}
.cj-foot a:hover{color:var(--ink)}
.cj-foot p{margin:0;max-width:760px}
@media (prefers-reduced-motion:reduce){.pr-light *{transition:none!important;animation:none!important}}
`;
