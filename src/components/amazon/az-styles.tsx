/**
 * Scoped styles for the Amazon review experience (.az).
 * Warm editorial look: cream paper, ink, burnt sienna, gold; hard edges, mono eyebrows, offset shadows.
 */
export function AzStyles() {
  return <style>{CSS}</style>;
}
const CSS = `
.az{--paper:#f6efe2;--card:#fffdf8;--ink:#17140f;--mute:#6a6354;--line:#ddd3bd;--sienna:#c8502a;--gold:#f2c230;--forest:#2d6a4a;--love:#3f8a55;--hate:#d63b2a;
  background:var(--paper);color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.5;-webkit-font-smoothing:antialiased;position:relative}
.az *{box-sizing:border-box}
.az a{color:inherit}
.az-wrap{max-width:1180px;margin:0 auto;padding:0 16px}
.az-mono,.az-eyebrow{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.az-eyebrow{font-size:11px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--sienna)}
.az-display{font-weight:900;letter-spacing:-.035em;line-height:.95}
.az-h1{font-size:clamp(42px,9vw,96px);font-weight:900;letter-spacing:-.045em;line-height:.92;margin:14px 0 18px}
.az-h1 mark{background:linear-gradient(transparent 62%,rgba(242,194,48,.7) 62%);color:var(--sienna);padding:0 2px}
.az-h2{font-size:clamp(28px,5vw,48px);line-height:1;font-weight:900;letter-spacing:-.03em;margin:8px 0 0}
.az-sub{font-size:clamp(16px,2.2vw,20px);color:var(--mute);max-width:640px}
.az-section{border-top:2px solid var(--ink);padding:44px 0}
.az-sh{display:grid;gap:14px;margin-bottom:28px}
@media(min-width:900px){.az-sh{grid-template-columns:1fr 2fr;gap:40px}}
.az-lead{font-size:clamp(16px,2vw,19px);color:var(--mute);margin:0}
.az-card{background:var(--card);border:2px solid var(--ink);padding:18px}
.az-card.hover{transition:box-shadow .15s,transform .15s}.az-card.hover:hover{box-shadow:5px 5px 0 var(--ink);transform:translate(-2px,-2px)}
.az-dark{background:var(--ink);color:var(--paper);border-top:2px solid var(--ink)}
.az-dark .az-lead,.az-dark .az-sub{color:rgba(246,239,226,.7)}
.az-dark .az-eyebrow{color:var(--gold)}
.az-grain{position:relative;overflow:hidden}
.az-grain:after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.07;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.az-grain>*{position:relative;z-index:1}
.az-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--ink);color:var(--paper);border:2px solid var(--ink);padding:15px 24px;font-weight:800;font-size:16px;cursor:pointer;text-decoration:none;transition:background .12s,color .12s}
.az-btn:hover{background:var(--sienna);border-color:var(--sienna);color:#fff}
.az-btn[disabled]{opacity:.55;cursor:wait}
.az-btn.alt{background:var(--sienna);border-color:var(--sienna);color:#fff}.az-btn.alt:hover{background:var(--ink);border-color:var(--ink)}
.az-btn.ghost{background:transparent;color:var(--ink)}.az-btn.ghost:hover{background:var(--ink);color:var(--paper);border-color:var(--ink)}
.az-dark .az-btn.ghost{color:var(--paper);border-color:rgba(246,239,226,.5)}.az-dark .az-btn.ghost:hover{background:var(--paper);color:var(--ink)}
.az-btn.gold{background:var(--gold);border-color:var(--gold);color:var(--ink)}.az-btn.gold:hover{background:#fff;border-color:#fff}
.az-chip{display:inline-block;border:1px solid rgba(23,20,15,.4);padding:6px 12px;font-size:13px;font-weight:700;background:transparent;cursor:pointer;color:inherit;font-family:inherit}
.az-chip:hover,.az-chip.on{background:var(--ink);color:var(--paper);border-color:var(--ink)}
.az-tag{display:inline-block;font-family:ui-monospace,Menlo,monospace;font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;padding:2px 7px;border:1px solid currentColor}
.az-tag.verified{color:var(--forest)}.az-tag.reviewer-sentiment{color:#8a6a00}.az-tag.editorial{color:var(--sienna)}.az-tag.unavailable{color:var(--mute)}
/* lookup */
.az-lookup{display:flex;gap:8px;flex-wrap:wrap;margin-top:22px}
.az-input{flex:1 1 280px;min-width:0;height:60px;font-size:16px;padding:0 16px;border:2px solid var(--ink);background:#fff;color:var(--ink);border-radius:0;font-family:ui-monospace,Menlo,monospace}
.az-input::placeholder{font-family:ui-sans-serif,system-ui,sans-serif;color:#8d8570}
.az-input:focus{outline:4px solid rgba(200,80,42,.3)}
.az-lookup .az-btn{height:60px}
.az-err{color:var(--hate);font-weight:700;margin-top:14px}
/* overlay */
.az-ov{position:fixed;inset:0;z-index:100;background:rgba(23,20,15,.96);color:var(--paper);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto}
.az-ov-in{width:100%;max-width:640px}
.az-ov h2{font-size:clamp(32px,6vw,48px);font-weight:900;letter-spacing:-.03em;margin:10px 0 6px;text-align:center}
.az-ov-steps{list-style:none;padding:0;margin:26px 0 0;display:grid;gap:4px}
.az-ov-step{display:flex;gap:14px;align-items:center;padding:10px 6px;opacity:.38;transition:opacity .2s}
.az-ov-step.on,.az-ov-step.done{opacity:1}
.az-ov-step i{flex:none;width:32px;height:32px;border-radius:50%;border:2px solid rgba(246,239,226,.35);display:grid;place-items:center;font:700 12px ui-monospace,monospace;font-style:normal}
.az-ov-step.on i{background:var(--gold);border-color:var(--gold);color:var(--ink);animation:azp 1s infinite}
.az-ov-step.done i{background:var(--forest);border-color:var(--forest);color:#fff}
.az-ov-step b{display:block;font-weight:800}
.az-ov-step.done b{text-decoration:line-through;text-decoration-color:rgba(246,239,226,.4);opacity:.8}
.az-ov-step small{display:block;font:12px ui-monospace,monospace;color:rgba(246,239,226,.55)}
.az-ov-step.on small{color:var(--gold)}
@keyframes azp{50%{transform:scale(1.18)}}
/* ticker */
.az-ticker{overflow:hidden;background:var(--ink);color:var(--paper);border-top:2px solid var(--ink);border-bottom:2px solid var(--ink);white-space:nowrap}
.az-ticker div{display:inline-block;padding:11px 0;animation:azm 55s linear infinite;font:700 12px ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}
.az-ticker span{margin:0 26px}.az-ticker span b{color:var(--gold)}
@keyframes azm{to{transform:translateX(-50%)}}
@media(prefers-reduced-motion:reduce){.az-ticker div,.az-ov-step.on i{animation:none}}
/* hero bento */
.az-hero-grid{display:grid;gap:34px;padding:42px 0 54px}
@media(min-width:960px){.az-hero-grid{grid-template-columns:1.4fr 1fr;align-items:center}}
.az-bento{display:none;grid-template-columns:repeat(6,1fr);grid-auto-rows:78px;gap:8px;max-width:440px;margin:0 auto}
@media(min-width:960px){.az-bento{display:grid}}
.az-bento>div{padding:14px;display:flex;flex-direction:column;justify-content:space-between}
.az-bento .big{font-weight:900;font-size:30px;line-height:1;letter-spacing:-.03em}
/* feed */
.az-grid{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.az-fc{display:flex;flex-direction:column;background:var(--card);border:2px solid var(--ink);text-decoration:none;transition:box-shadow .15s,transform .15s}
.az-fc:hover{box-shadow:5px 5px 0 var(--ink);transform:translate(-2px,-2px)}
.az-fc .im{position:relative;background:#fff;border-bottom:2px solid var(--ink)}
.az-fc img{width:100%;height:220px;object-fit:contain;padding:16px;display:block}
.az-fc .sc{position:absolute;top:0;right:0;background:var(--ink);color:var(--paper);padding:8px 10px;text-align:center;min-width:54px}
.az-fc .sc b{display:block;font-size:22px;font-weight:900;line-height:1}.az-fc .sc small{font:9px ui-monospace,monospace;opacity:.6}
.az-fc .br{position:absolute;left:0;bottom:0;background:rgba(246,239,226,.92);padding:3px 8px}
.az-fc .b{padding:16px;display:flex;flex-direction:column;gap:8px;flex:1}
.az-fc h3{font-size:16px;font-weight:800;line-height:1.2;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.az-fc .hl{font-size:16px;font-weight:800;font-style:italic;color:var(--sienna);line-height:1.25}
.az-fc .vd{margin:0;font-size:13px;color:var(--mute);font-style:italic;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.az-fc .ft{margin-top:auto;padding-top:10px;border-top:1px solid rgba(23,20,15,.15);display:flex;justify-content:space-between;font-weight:800}
.az-stars{color:var(--gold);letter-spacing:2px}
/* review hero */
.az-hero{display:grid;gap:30px;padding:26px 0 44px}
@media(min-width:900px){.az-hero{grid-template-columns:1fr 1fr;gap:48px;align-items:start}}
.az-main-img{position:relative;background:#fff;border:2px solid var(--ink);aspect-ratio:1/1;display:grid;place-items:center;padding:20px}
.az-main-img img{width:100%;height:100%;object-fit:contain}
.az-badge{position:absolute;top:0;left:0;background:var(--sienna);color:#fff;padding:10px 14px;text-align:center;min-width:76px}
.az-badge small{display:block;font:9px ui-monospace,monospace;letter-spacing:.14em;opacity:.85;text-transform:uppercase}
.az-badge b{display:block;font-size:38px;font-weight:900;line-height:1;margin-top:2px}
.az-gallery{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;padding:10px 2px 4px;-webkit-overflow-scrolling:touch}
.az-gallery button{flex:none;width:78px;height:78px;border:2px solid rgba(23,20,15,.3);background:#fff;padding:4px;scroll-snap-align:start;cursor:pointer}
.az-gallery button.on{border-color:var(--ink);outline:3px solid rgba(200,80,42,.4)}
.az-gallery img{width:100%;height:100%;object-fit:contain}
.az-rating{display:flex;flex-wrap:wrap;gap:8px 24px;align-items:center;padding:14px 0;border-top:2px solid var(--ink);border-bottom:2px solid var(--ink);margin:16px 0}
.az-price{font-size:clamp(34px,5vw,48px);font-weight:900;letter-spacing:-.03em;color:var(--sienna);line-height:1}
.az-specline{display:grid;grid-template-columns:1fr 1fr;gap:10px 16px;margin:16px 0}
.az-specline span{display:block;font:10px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--mute)}
.az-specline b{font-size:14px}
.az-two{display:grid;gap:18px}
@media(min-width:800px){.az-two{grid-template-columns:1fr 1fr}}
.az-pt{border-collapse:collapse;width:100%;font-size:14px;background:var(--card);border:2px solid var(--ink)}
.az-pt th{text-align:left;padding:10px;border-bottom:2px solid var(--ink);font:700 11px ui-monospace,Menlo,monospace;text-transform:uppercase;letter-spacing:.08em}
.az-pt td{padding:10px;border-bottom:1px solid rgba(23,20,15,.15)}
.az-theme{padding:4px 0 14px 14px;border-left:3px solid var(--love);margin-bottom:12px}
.az-hate .az-theme{border-color:var(--hate)}
.az-theme b{display:block;font-size:19px;font-weight:800;line-height:1.2}
.az-theme .d{display:block;font-size:14px;opacity:.7;margin-top:3px}
.az-theme .s{font-size:13px;letter-spacing:1px}
.az-pattern{background:var(--sienna);color:#fff;padding:clamp(22px,4vw,44px);margin-top:22px}
.az-pattern .az-eyebrow{color:rgba(255,255,255,.8)}
.az-pattern p{font-size:clamp(20px,3vw,30px);font-weight:800;line-height:1.2;letter-spacing:-.01em;margin:10px 0 0}
.az-ul{margin:0;padding-left:20px;display:grid;gap:8px}
.az-persona{display:flex;gap:12px}.az-persona .e{font-size:30px;line-height:1}
.az-top ol{margin:0;padding:0;list-style:none;display:grid;gap:0}
.az-top li{display:flex;gap:16px;align-items:baseline;padding:13px 0;border-bottom:1px solid var(--line);font-weight:700;font-size:17px}
.az-top li em{flex:none;font-style:normal;font-weight:900;font-size:30px;color:var(--sienna);min-width:44px;line-height:1;letter-spacing:-.03em}
.az-top li.skip em{color:var(--hate)}
.az-alt{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.az-alt .az-card{display:flex;flex-direction:column;gap:8px}
.az-pos{display:inline-block;align-self:flex-start;font:700 10px ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;padding:3px 8px;border:1px solid currentColor}
.az-pos.cheaper{color:var(--forest)}.az-pos.better{color:var(--love)}.az-pos.premium{color:var(--sienna)}.az-pos.similar{color:var(--ink)}.az-pos.different{color:#8a6a00;background:rgba(242,194,48,.25)}
/* meme */
.az-memetitle{display:inline-block;background:var(--sienna);color:#fff;padding:12px 22px}
.az-memetitle b{display:block;font-size:clamp(22px,4vw,32px);font-weight:900;letter-spacing:-.02em;margin-top:2px}
.az-chat{display:grid;gap:10px;max-width:720px;margin:34px auto 0}
.az-msg{padding:14px 18px;border-left:4px solid rgba(246,239,226,.4);background:rgba(246,239,226,.06)}
.az-msg.wallet{border-color:var(--hate);background:rgba(214,59,42,.12)}.az-msg.you{border-color:var(--love);background:rgba(63,138,85,.14)}.az-msg.other{border-color:var(--gold);background:rgba(242,194,48,.1)}
.az-msg small{display:block;font:700 10px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.65}
.az-msg p{margin:4px 0 0;font-size:clamp(19px,3vw,26px);font-weight:800;line-height:1.2}
/* scorecard */
.az-score-grid{display:grid;gap:34px}
@media(min-width:900px){.az-score-grid{grid-template-columns:2fr 1fr;align-items:start}}
.az-bar{margin-bottom:22px}
.az-bar .r{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}
.az-bar .n{font-weight:900;letter-spacing:.04em;text-transform:uppercase}
.az-bar .v{font-weight:900;font-size:26px;letter-spacing:-.02em}.az-bar .v small{font:12px ui-monospace,monospace;color:var(--mute);font-weight:400}
.az-bar .t{height:9px;background:var(--paper);border:1px solid rgba(23,20,15,.25);margin-top:6px;overflow:hidden}
.az-bar .t span{display:block;height:100%}
.az-bar p{margin:6px 0 0;font-size:13px;color:var(--mute)}
.az-overall{background:var(--ink);color:var(--paper);padding:28px}
@media(min-width:900px){.az-overall{position:sticky;top:90px}}
.az-overall .num{font-size:clamp(72px,10vw,104px);font-weight:900;letter-spacing:-.05em;line-height:1;color:var(--gold)}
.az-overall .num small{font:18px ui-monospace,monospace;color:rgba(246,239,226,.6);letter-spacing:0}
/* 30s */
.az-seg{display:grid;margin-bottom:10px}
@media(min-width:640px){.az-seg{grid-template-columns:150px 1fr}}
.az-seg .l{padding:10px 12px;color:#fff;font:700 11px ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;display:flex;align-items:center}
.az-seg .t{background:var(--card);border:2px solid var(--ink);padding:12px 16px;font-size:17px;font-weight:600}
@media(min-width:640px){.az-seg .t{border-left:0}}
/* content kit */
.az-fmt{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
@media(min-width:700px){.az-fmt{grid-template-columns:repeat(5,1fr)}}
.az-fmt button{text-align:left;padding:12px;border:2px solid rgba(246,239,226,.3);background:rgba(246,239,226,.05);color:var(--paper);cursor:pointer;font:inherit}
.az-fmt button:hover{border-color:rgba(246,239,226,.7)}
.az-fmt button.on{border-color:var(--gold);background:rgba(242,194,48,.14)}
.az-fmt .e{font-size:24px;display:block}.az-fmt b{display:block;font-size:14px;line-height:1.15;margin-top:4px}
.az-out{white-space:pre-wrap;background:var(--paper);color:var(--ink);border:2px solid var(--paper);padding:20px;font:14px/1.6 ui-monospace,Menlo,monospace;margin-top:20px}
.az-det{border:2px solid var(--ink);background:var(--card);margin-bottom:10px}
.az-det summary{cursor:pointer;padding:14px 16px;font-weight:800;display:flex;gap:10px;align-items:center;justify-content:space-between;list-style:none}
.az-det summary::-webkit-details-marker{display:none}
.az-det p{margin:0;padding:0 16px 16px;color:var(--mute);font-size:14px}
/* sticky mobile buy bar */
.az-sticky{position:fixed;left:0;right:0;bottom:0;z-index:40;background:var(--ink);color:var(--paper);border-top:3px solid var(--sienna);padding:10px 12px calc(10px + env(safe-area-inset-bottom));display:flex;gap:10px;align-items:center}
.az-sticky .m{min-width:0;flex:1}
.az-sticky .m b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}
.az-sticky .m span{font:12px ui-monospace,monospace;opacity:.7}
.az-sticky .az-btn{padding:12px 18px;flex:none}
.az-sticky button.x{background:none;border:0;color:var(--paper);opacity:.6;font-size:20px;padding:6px;cursor:pointer}
@media(min-width:900px){.az-sticky{display:none}}
.az-fine{font-size:12px;color:var(--mute)}
.az-dark .az-fine{color:rgba(246,239,226,.55)}
`;
