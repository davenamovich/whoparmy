"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteFooter } from "@/components/shell/site-footer";
import { agent37SwitchAction, enrollLane, type BetaLane } from "@/lib/beta-core";
import { stashRefFromUrl } from "@/lib/ref-stash";
import { JoeSays } from "@/components/joe-says";

const CONNECT = "/api/auth/whop?next=" + encodeURIComponent("/beta?lane=muse");
const AGENT37_CONNECT = "/api/auth/whop?next=" + encodeURIComponent("/beta?lane=agent37");

type Task = { id: string; title: string; instructions: string; bountyCents: number; slots: number; campaignId: string; campaign?: { brandName: string; product: string } };
type Campaign = { id: string; company: string; product: string; brandName: string; fundedCents: number; defaultBountyCents: number; tasks: Task[] };
type Tester = {
  lane: string; museMail: string; deliveryEmail: string; day0VerifiedBy: string; day0VerifiedAt: string | null; niche: string; boardHandle: string;
  businessName: string; businessWebsite: string | null; offerText: string;
  researchStatus: string; researchJobId: string | null;
  facebookPageRecorded: boolean; facebookPageUrl: string | null; pageName: string; postsPosted: number;
  fuelGranted: number; fuelUsed: number; bountyGranted: number; bountyUsed: number; bountyUnlocked: boolean;
  panelCostAckAt: string | null;
} | null;
type Claim = { id: string; status: string; task: Task & { campaign: { brandName: string } }; report: { id: string; reviewStatus: string } | null };
type Data = {
  campaigns: Campaign[]; board: Task[]; tester: Tester; userEmail: string; deliveryEmail: string;
  skills: Array<{ skillKey: string; version: string }>;
  claims: Claim[];
  memes: Array<{ id: string; caption: string; imageUrl: string; status: string }>;
  posts: Array<{ id: string; caption: string; status: string }>;
  ledger: Array<{ id: string; amountCents: number; kind: string; memo: string }>;
  pendingReports: Array<{ id: string; built: string; purpose: string; claim: { task: Task } }>;
};

async function api(action: string, body: Record<string, unknown> = {}) {
  const r = await fetch("/api/beta", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...body }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Request failed");
  return j;
}

const card = "rounded-3xl border border-border bg-card p-5 shadow-[var(--de-shadow-soft)]";
const h2 = "text-2xl font-bold";
const note = "mt-3 text-sm text-muted-foreground";

export default function BetaPage() {
  const [data, setData] = useState<Data | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [prompt, setPrompt] = useState("");
  const [entryLane, setEntryLane] = useState<BetaLane | null>(null);
  const [enrollStep, setEnrollStep] = useState(0);
  const [switchCollect, setSwitchCollect] = useState(false);
  const [f, setF] = useState<Record<string, string>>({});
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const load = useCallback(async () => {
    const r = await fetch("/api/beta");
    if (r.status === 401) { setSignedOut(true); return; }
    if (!r.ok) throw new Error("Could not load your beta HQ.");
    setData(await r.json());
  }, []);

  useEffect(() => {
    stashRefFromUrl();
    const laneParam = enrollLane(new URLSearchParams(window.location.search).get("lane"));
    setEntryLane(laneParam);
    if (laneParam) setEnrollStep(1);
    load().catch((e) => setError(e.message));
  }, [load]);

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label); setError("");
    try { await fn(); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(""); }
  };

  if (signedOut) {
    return (
      <main className="paper min-h-screen w-full">
        <div className="mx-auto max-w-6xl px-5 py-8">
          <header className="flex items-center justify-between border-b border-border pb-5">
            <a href="/" className="font-display text-xs font-extrabold tracking-[0.14em]">PLUNDER <span className="text-amber-700">&amp;</span> RIFFLE</a>
            <a href={CONNECT} className="font-semibold text-accent underline">Continue with Whop</a>
          </header>

          <section className="py-14 md:py-20">
            <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--de-teal-dark)] uppercase">Plunder &amp; Riffle — Open Beta</p>
            <h1 className="mt-6 max-w-4xl font-display text-5xl font-extrabold leading-[1.02] tracking-tight md:text-7xl">Your business, worked on from <span className="text-amber-700">Day 0.</span></h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">We are the test: Plunder &amp; Riffle itself is the offer under test. Bring a business. Choose Muse for a Day 0 build, or Agent37 to have your business researched and your standing brief loaded when your instance is provisioned.</p>
            <div className="mt-6 max-w-2xl"><JoeSays>We&apos;re the test, friend — the real thing, tried in the open, numbers and all. Bring a business, pick your door, and the work starts Day 0. I&apos;ll walk you through it.</JoeSays></div>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="h-12 rounded-full px-7 font-bold shadow-[var(--de-shadow-soft)]"><a href={CONNECT}>Continue with Whop</a></Button>
              <Button asChild size="lg" variant="outline" className="h-12 rounded-full px-7 font-semibold"><a href={AGENT37_CONNECT}>No Muse of your own? Start on Agent37</a></Button>
            </div>
            <p className="mt-4 max-w-2xl text-sm text-muted-foreground">Muse door: sign in with Whop; no email is collected on this page. Agent37 door: sign in with Whop, then enter your existing email address because everything is created for it. No API key is collected here.</p>

            <div className="mt-14 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1.3fr_auto_1fr]" aria-label="How the beta works: your business in, real work out">
              <div className="rounded-3xl border border-border bg-card p-5 shadow-[var(--de-shadow-soft)]">
                <p className="font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-teal-dark)]">IN</p>
                <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                  <li>Your business</li>
                  <li>Your niche</li>
                  <li>Twenty minutes</li>
                </ul>
              </div>
              <div aria-hidden="true" className="hidden items-center text-xl text-primary md:flex">→</div>
              <div className="rounded-3xl border border-accent bg-card p-5 shadow-[var(--de-shadow-soft)] text-center">
                <p className="font-mono text-xs font-medium tracking-[0.14em] text-accent">ENGINE</p>
                <p className="mt-3 font-display text-lg font-bold">Your agent</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">backed by the Plunder &amp; Riffle crew — Lead · Scout · Maker · Promoter · Analyst</p>
              </div>
              <div aria-hidden="true" className="hidden items-center text-xl text-primary md:flex">→</div>
              <div className="rounded-3xl border border-border bg-card p-5 shadow-[var(--de-shadow-soft)]">
                <p className="font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-teal-dark)]">OUT</p>
                <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                  {entryLane === "agent37" ? (
                    <>
                      <li>A Day 0 preview of your page</li>
                      <li>Posts drafted — nothing published</li>
                      <li>Real beta tasks, done and reported</li>
                    </>
                  ) : (
                    <>
                      <li>A Facebook Page, live</li>
                      <li>Your first posts</li>
                      <li>Real beta tasks, done and reported</li>
                    </>
                  )}
                </ul>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                ["1M", "token fuel seeded when you enroll"],
                ["10M", "bounty unlocked by a verified Day 0"],
                ["$0.20", "smallest task worth doing — your agent does the work"],
                ["$0", "revenue so far. The test stays honest."],
              ].map(([num, label]) => (
                <div key={label} className="rounded-3xl border border-border bg-card p-5 shadow-[var(--de-shadow-soft)]">
                  <p className="font-mono text-3xl font-semibold text-foreground">{num}</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="pb-4">
            <h2 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">Two doors. One beta.</h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">Muse isn&apos;t everywhere yet. That doesn&apos;t shut you out — it just picks your door.</p>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <div className={card}>
                <span className="inline-block rounded-full border border-amber-700 px-3 py-1 font-mono text-[11px] font-medium tracking-[0.12em] text-amber-700">MUSE — 7 COUNTRIES</span>
                <h3 className="mt-4 text-2xl font-bold">Start with Muse</h3>
                <p className={note}>If Muse is live where you live, this is your door: your own Muse, set up on Day 0 through the bridge. Muse is live in:</p>
                <ul className="mt-4 flex flex-wrap gap-2" aria-label="Countries where Muse is available">
                  {["United States", "Canada", "United Kingdom", "Japan", "Singapore", "Mexico", "Australia"].map((c) => (
                    <li key={c} className="rounded-full border border-border px-3 py-1 text-sm">{c}</li>
                  ))}
                </ul>
                <p className="mt-5"><a href={CONNECT} className="font-semibold text-accent underline">Continue with Whop →</a></p>
              </div>
              <div className="rounded-3xl border border-accent bg-card p-5 shadow-[var(--de-shadow-soft)]">
                <span className="inline-block rounded-full border border-accent px-3 py-1 font-mono text-[11px] font-medium tracking-[0.12em] text-accent">NO MUSE OF YOUR OWN?</span>
                <h3 className="mt-4 text-2xl font-bold">Start on Agent37</h3>
                <p className={note}>Your own agent on Agent37, running where you live.</p>
                <p className={note}>No Muse account and no Muse Mail — your existing email address is the address everything is created for.</p>
                <p className={note}>Deep research on your business becomes your agent&apos;s standing brief on your own Agent37 instance — nothing to paste anywhere.</p>
                <p className={note}>A 1M seed to start; your own P&amp;R key when you buy your first pack.</p>
                <p className={note}>Your agent reports back as a Day Log in its own chat.</p>
                <p className={note}>Same beta and tasks. The 10M bounty unlocks on a human-verified Day 0 build; it is token fuel, not cash.</p>
                <p className={note}>Next: enrolled → we research your business → your standing brief is written → it loads as your agent&apos;s first instruction when your instance is provisioned.</p>
                <p className={note}>This door enrolls you in the Agent37 lane.</p>
                <p className="mt-5"><a href={AGENT37_CONNECT} className="font-semibold text-accent underline">Join via Agent37 →</a></p>
              </div>
            </div>

            <p className="mt-8 max-w-3xl text-xl leading-relaxed font-medium md:text-2xl">New to Muse? Muse is Meta&apos;s personal AI agent — your own assistant that lives in the apps you already use, learns your business, and does real work with you: research, pages, posts, and content.</p>

            <div className={`mt-4 ${card}`}>
              <h2 className={h2}>The deal, plainly</h2>
              <p className={note}>Muse lane: email is set up inside Muse (Muse Mail first, then Agent Mail); it is never collected on this page.</p>
              <p className={note}>Agent37 lane: no new inbox — your existing email address is used and accounts are created for it.</p>
              <p className={note}>The bounty is seeded token fuel, not cash — the 10M-token bounty ledger unlocks on a verified Day 0, and revenue confirmed to date is $0. No API key is ever collected here. Nothing goes out without your say-so.</p>
            </div>
          </section>
          <SiteFooter />
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="paper min-h-screen w-full">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="text-muted-foreground">Loading your beta HQ…</p>
          {error ? <p role="alert" className="mt-4 text-destructive">{error}</p> : null}
        </div>
      </main>
    );
  }

  const t = data.tester;
  const panelOpen = Boolean(t?.bountyUnlocked && t?.panelCostAckAt);

  return (
    <main className="paper min-h-screen w-full">
      <div className="mx-auto max-w-6xl px-5 py-8">
        <header className="flex justify-between">
          <a href="/" className="font-display text-xs font-extrabold tracking-[0.14em]">PLUNDER <span className="text-amber-700">&amp;</span> RIFFLE</a>
          <span className="text-sm text-muted-foreground">Signed in with Whop</span>
        </header>

        <section className="py-12">
          <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--de-teal-dark)] uppercase">Agentic Beta HQ</p>
          <h1 className="mt-4 text-5xl font-extrabold">Your beta journey</h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">The test stays honest: $0 revenue so far. Bounties are seeded token fuel, and this build never sends or posts anything.</p>
          <div className="mt-5 max-w-2xl"><JoeSays>This is your journey board — fuel, bounty, the Panel, all written down plain. A test you can&apos;t read isn&apos;t a test. One step at a time, and I&apos;ll tell you what each one means.</JoeSays></div>
          {error ? <p role="alert" className="mt-4 text-destructive">{error}</p> : null}

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <section className={card}>
              <h2 className={h2}>{(t?.lane ?? entryLane) === "agent37" ? "Step 0 · Your existing email address" : (t?.lane ?? entryLane) === "muse" ? "Step 0 · Your email is set up in Muse" : "Step 0 · Pick your door"}</h2>
              <p className={note}>{(t?.lane ?? entryLane) === "agent37"
                ? "Your existing email address is the address everything is created for. No new inbox is needed."
                : (t?.lane ?? entryLane) === "muse"
                ? "No email is collected on this page — and you don’t need a Muse account yet. Your starter prompt does the email setup inside Muse, first thing: your Muse creates your Muse Mail inbox, then Agent Mail on top of it, and reads the verification code itself. That happens in Muse, before any account, purchase, or build."
                : "Two doors, one beta — pick yours below. Nothing is preselected."}</p>
              {t ? (
                <>
                <p className={note}>Your lane: {t.lane === "agent37" ? "Agent37" : "Muse"}. {t.lane === "agent37" ? (
                  <Button size="sm" variant="outline" disabled={busy === "enroll"} onClick={() => run("enroll", () => api("enroll", { lane: "muse", niche: t.niche, boardHandle: t.boardHandle }))}>Switch to Muse</Button>
                ) : agent37SwitchAction(t.deliveryEmail) === "commit" ? (
                  <Button size="sm" variant="outline" disabled={busy === "enroll"} onClick={() => run("enroll", () => api("enroll", { lane: "agent37", deliveryEmail: t.deliveryEmail, niche: t.niche, boardHandle: t.boardHandle }))}>Switch to Agent37</Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setSwitchCollect(true)}>Switch to Agent37</Button>
                )}</p>
                {t.lane !== "agent37" && switchCollect ? (
                  <div className="mt-3">
                    <Input type="email" placeholder="Your existing email address" value={f.deliveryEmail ?? data.userEmail ?? ""} onChange={set("deliveryEmail")} />
                    <p className={note}>Filled in from your Whop login — not saved yet. Check it: your key and accounts are created for this address. The switch happens when you save.</p>
                    <Button className="mt-2" size="sm" disabled={busy === "enroll"} onClick={() => run("enroll", async () => { await api("enroll", { lane: "agent37", deliveryEmail: f.deliveryEmail ?? data.userEmail ?? "", niche: t.niche, boardHandle: t.boardHandle }); setSwitchCollect(false); })}>Save &amp; switch to Agent37</Button>
                  </div>
                ) : null}
                {t.lane === "agent37" ? <><Input className="mt-3" type="email" placeholder="Your existing email address" value={f.deliveryEmail ?? data.deliveryEmail ?? ""} onChange={set("deliveryEmail")} /><Button className="mt-2" size="sm" variant="outline" disabled={busy === "save-email"} onClick={() => run("save-email", () => api("enroll", { lane: "agent37", deliveryEmail: f.deliveryEmail ?? data.deliveryEmail, niche: t.niche, boardHandle: t.boardHandle }))}>Save delivery email</Button><p className={note}>A 1M seed to start; your own P&amp;R key when you buy your first pack. The 10M bounty unlocks on a human-verified Day 0 build.</p><p className={note}>Next: enrolled → we research your business → your standing brief is written → it loads as your agent&apos;s first instruction when your instance is provisioned.</p>{t.day0VerifiedAt ? <p className={note}>Day 0 verified by the house on {new Date(t.day0VerifiedAt).toLocaleDateString("en-US")} — the 10M bounty is unlocked.</p> : null}</> : null}
                <p className={note}>{t.lane === "agent37"
                  ? "Enrollment seeds 1M fuel. Deep research on your business becomes your agent’s standing brief on your own Agent37 instance."
                  : `${t.museMail ? `${t.museMail} · ` : ""}Lane: Muse first, Agent37 second. Enrollment seeds 1M fuel. Your starter prompt is in the Deep research card below — its Step 0 is the email setup.`}</p>
                </>
              ) : (
                <div className="mt-4 space-y-3">
                  <JoeSays>{enrollStep === 0 ? "First things first — which door is yours? Pick one and we walk from there." : enrollStep === 1 ? "Tell me what you're testing. A niche and a name for the board — that's all I need." : "Last one. Then you're in, and the fuel lands."}</JoeSays>
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                      <span>Question {enrollStep + 1} of 3</span><span>{Math.round((enrollStep / 3) * 100)}%</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={enrollStep + 1} aria-valuemin={1} aria-valuemax={3} aria-label={`Question ${enrollStep + 1} of 3`}>
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((enrollStep + 1) / 3) * 100}%` }} />
                    </div>
                  </div>
                  {enrollStep === 0 ? (
                    <div className="grid gap-2.5">
                      <button type="button" aria-pressed={entryLane === "muse"} onClick={() => { setEntryLane("muse"); setEnrollStep(1); }} className={`rounded-2xl border px-4 py-3 text-left transition-colors ${entryLane === "muse" ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/60"}`}>
                        <span className="block text-[15px] font-semibold">Have your own Muse</span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">Your own Muse, set up on Day 0 through the bridge.</span>
                      </button>
                      <button type="button" aria-pressed={entryLane === "agent37"} onClick={() => { setEntryLane("agent37"); setEnrollStep(1); }} className={`rounded-2xl border px-4 py-3 text-left transition-colors ${entryLane === "agent37" ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/60"}`}>
                        <span className="block text-[15px] font-semibold">No Muse of your own — Agent37</span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">Your own agent on Agent37, running where you live.</span>
                      </button>
                    </div>
                  ) : enrollStep === 1 ? (
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground">Your door: <strong className="text-foreground">{entryLane === "agent37" ? "Agent37" : "Muse"}</strong> — <button type="button" className="underline underline-offset-4" onClick={() => setEnrollStep(0)}>change</button></p>
                      <Input placeholder="Your test niche (optional)" value={f.niche ?? ""} onChange={set("niche")} />
                      <Input placeholder="Board handle (optional)" value={f.board ?? ""} onChange={set("board")} />
                      <div className="flex items-center justify-between gap-3">
                        <Button variant="outline" className="rounded-full" onClick={() => setEnrollStep(0)}>Back</Button>
                        <Button className="rounded-full" onClick={() => setEnrollStep(2)}>Continue</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {entryLane === "agent37" ? <Input type="email" placeholder="Your existing email address" value={f.deliveryEmail ?? data.deliveryEmail ?? data.userEmail ?? ""} onChange={set("deliveryEmail")} /> : null}
                      <Button className="rounded-full" disabled={busy === "enroll" || entryLane === null} onClick={() => run("enroll", () => api("enroll", { lane: entryLane, deliveryEmail: f.deliveryEmail ?? data.deliveryEmail ?? data.userEmail, niche: f.niche ?? "", boardHandle: f.board ?? "" }))}>Enroll and seed 1M fuel</Button>
                      <p className="text-sm text-muted-foreground">{entryLane === "agent37"
                        ? "Your existing email address is the address everything is created for. Enrolling does not ask for a new email address."
                        : "Enrolling never asks for an email. After you enroll, craft your starter prompt below and paste it into your Muse — the prompt sets up your email first, then your free Kaggle compute + TTS voice lab after setup."}</p>
                      <Button variant="outline" className="rounded-full" onClick={() => setEnrollStep(1)}>Back</Button>
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className={card}>
              <h2 className={h2}>My journey</h2>
              {t ? (
                <>
                  <p className={note}>Fuel: {t.fuelUsed.toLocaleString()} / {t.fuelGranted.toLocaleString()} used · Bounty: {t.bountyUsed.toLocaleString()} / {t.bountyGranted.toLocaleString()} used</p>
                  <p className="mt-2 text-sm">Bounty unlock: {t.bountyUnlocked ? "Day 0 verified — 10M unlocked" : t.lane === "agent37" ? "The 10M bounty unlocks on a human-verified Day 0 build" : "Record a Facebook Page and at least one post"}</p>
                  <p className="mt-2 text-sm">Panel: {panelOpen ? "Unlocked" : t.bountyUnlocked ? "Acknowledge the panel cost to unlock" : "Locked until bounty unlock"} · Core Skills: {panelOpen ? "Unlocked" : "Locked until Panel"}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {!t.bountyUnlocked ? null : !t.panelCostAckAt ? (
                      <Button size="sm" disabled={busy === "ack"} onClick={() => run("ack", () => api("ack-panel"))}>Unlock the Panel (Opus + Fable burn my tokens at premium rates)</Button>
                    ) : null}
                    {panelOpen ? ["replicator", "design-engine", "taste-finish-gate"].map((k) => (
                      <Button key={k} size="sm" variant="outline" disabled={busy === k} onClick={() => run(k, () => api("skill", { skillKey: k, version: "beta" }))}>
                        {data.skills.some((s) => s.skillKey === k) ? "✓ " : ""}Check: {k}
                      </Button>
                    )) : null}
                  </div>
                </>
              ) : <p className={note}>Enroll to start the journey.</p>}
            </section>
          </div>

          {t ? (
            <section className={`mt-4 ${card}`}>
              <h2 className={h2}>Your business — website or offer</h2>
              <p className={note}>{t.lane === "agent37"
                ? "Your agent builds from your website or the offer you want to promote. Deep research on your business becomes its standing brief on your own Agent37 instance. One of the two is required: with neither, there is nothing to build from."
                : "Your Muse builds from one of two things: your website, or the offer you want to promote. With a website, beta runs the exact deep research /build runs (research_brand via the bridge) and the results land on your brand profile. No website? Give the offer instead — your profile is built from it, and no website research is claimed. One of the two is required: with neither, there is nothing to build from."}</p>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <Input placeholder="Business name" value={f.biz ?? t.businessName ?? ""} onChange={set("biz")} />
                <Input placeholder="Business website (optional if you give an offer)" value={f.site ?? t.businessWebsite ?? ""} onChange={set("site")} />
              </div>
              <div className="mt-3">
                <Input placeholder="No website? The offer you want to promote — e.g. 'My $497 roof-inspection package for homeowners'" value={f.offer ?? t.offerText ?? ""} onChange={set("offer")} />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button disabled={busy === "research"} onClick={() => run("research", () => api("research", { businessName: f.biz ?? t.businessName, businessWebsite: f.site ?? t.businessWebsite ?? "", offerText: f.offer ?? t.offerText ?? "" }))}>Run deep research</Button>
                <Button variant="outline" disabled={busy === "refresh" || !t.researchJobId} onClick={() => run("refresh", () => api("research-refresh"))}>Check research status</Button>
                <span className="text-sm text-muted-foreground">Status: {t.researchStatus === "offer" ? "Built from your offer — no website research run" : t.researchStatus}</span>
              </div>
              {t.lane !== "agent37" ? <div className="mt-4">
                <Button variant="outline" disabled={busy === "prompt"} onClick={() => run("prompt", async () => {
                  const r = await fetch("/api/blueprint", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "setup" }) });
                  const j = await r.json().catch(() => ({}));
                  if (!r.ok) throw new Error(j.error || "Could not craft the prompt");
                  setPrompt(j.prompt || "");
                })}>Craft my starter prompt (from my research)</Button>
                {prompt ? <textarea readOnly value={prompt} className="mt-3 h-48 w-full rounded-md border border-border bg-background p-3 text-xs" /> : null}
              </div> : <p className={note}>Deep research on your business becomes your agent&apos;s standing brief on your own Agent37 instance, alongside its research file.</p>}
            </section>
          ) : null}

          {t && t.lane !== "agent37" ? (
            <section className={`mt-4 ${card}`}>
              <h2 className={h2}>Day 0 · Your niche Facebook Page</h2>
              <p className={note}>The universal deliverable: a Facebook Page for your niche, with first posts live. Recording it here (with at least one post) unlocks the 10M bounty.</p>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <Input placeholder="Page name" value={f.pageName ?? t.pageName ?? ""} onChange={set("pageName")} />
                <Input placeholder="Facebook Page URL" value={f.pageUrl ?? t.facebookPageUrl ?? ""} onChange={set("pageUrl")} />
                <Input placeholder="Posts posted (count)" type="number" value={f.posts ?? String(t.postsPosted ?? 0)} onChange={set("posts")} />
              </div>
              <Button className="mt-4" disabled={busy === "day0"} onClick={() => run("day0", () => api("day0", { facebookPageRecorded: Boolean(f.pageUrl ?? t.facebookPageUrl), facebookPageUrl: f.pageUrl ?? t.facebookPageUrl ?? "", pageName: f.pageName ?? t.pageName, postsPosted: Number(f.posts ?? t.postsPosted ?? 0) }))}>Record Day 0</Button>
            </section>
          ) : null}

          <section className={`mt-4 ${card}`}>
            <h2 className={h2}>Campaigns &amp; task board</h2>
            <p className={note}>Micro-tasks pay from the campaign pool on an approved report. Bounty floor $0.20. Funding a pool is a record here — no payment is processed.</p>
            <div className="mt-4 grid gap-3 md:grid-cols-4">
              <Input placeholder="Company" value={f.company ?? ""} onChange={set("company")} />
              <Input placeholder="Product / offer" value={f.product ?? ""} onChange={set("product")} />
              <Input placeholder="Pool (cents)" type="number" value={f.pool ?? ""} onChange={set("pool")} />
              <Button disabled={busy === "campaign"} onClick={() => run("campaign", () => api("campaign", { company: f.company ?? "", product: f.product ?? "", brandName: f.company ?? "", fundedCents: Number(f.pool ?? 0), defaultBountyCents: 20 }))}>Create campaign</Button>
            </div>
            {data.campaigns.map((cmp) => (
              <article key={cmp.id} className="mt-4 border-t border-border/60 pt-4">
                <h3 className="font-bold">{cmp.brandName} · {cmp.product}</h3>
                <p className="text-sm text-muted-foreground">Pool ${(cmp.fundedCents / 100).toFixed(2)} · {cmp.tasks.length} tasks</p>
                <div className="mt-3 grid gap-3 md:grid-cols-4">
                  <Input placeholder="Task title" value={f[`tt-${cmp.id}`] ?? ""} onChange={set(`tt-${cmp.id}`)} />
                  <Input placeholder="Bounty (cents, ≥20)" type="number" value={f[`tb-${cmp.id}`] ?? ""} onChange={set(`tb-${cmp.id}`)} />
                  <Input placeholder="Slots" type="number" value={f[`ts-${cmp.id}`] ?? "1"} onChange={set(`ts-${cmp.id}`)} />
                  <Button size="sm" variant="outline" disabled={busy === cmp.id} onClick={() => run(cmp.id, () => api("task", { campaignId: cmp.id, title: f[`tt-${cmp.id}`] ?? "", bountyCents: Number(f[`tb-${cmp.id}`] ?? 20), slots: Number(f[`ts-${cmp.id}`] ?? 1) }))}>Add task</Button>
                </div>
              </article>
            ))}
            <h3 className="mt-6 font-bold">Open tasks</h3>
            {data.board.length === 0 ? <p className={note}>No open tasks yet.</p> : data.board.map((task) => (
              <div key={task.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                <div>
                  <p className="font-semibold">{task.title} <span className="text-muted-foreground">· {task.campaign?.brandName} · ${(task.bountyCents / 100).toFixed(2)} · {task.slots} slot(s)</span></p>
                  {task.instructions ? <p className="text-sm text-muted-foreground">{task.instructions}</p> : null}
                </div>
                <Button size="sm" disabled={!t || busy === task.id} onClick={() => run(task.id, () => api("claim", { taskId: task.id }))}>Claim</Button>
              </div>
            ))}
          </section>

          {t ? (
            <section className={`mt-4 ${card}`}>
              <h2 className={h2}>My claims &amp; reports</h2>
              {data.claims.length === 0 ? <p className={note}>Claim a task, do the work with your agent, then file the five-line report.</p> : data.claims.map((cl) => (
                <div key={cl.id} className="mt-4 border-t border-border/60 pt-4">
                  <p className="font-semibold">{cl.task.title} <span className="text-muted-foreground">· {cl.status}{cl.report ? ` · report ${cl.report.reviewStatus}` : ""}</span></p>
                  {!cl.report ? (
                    <div className="mt-3 grid gap-2">
                      <Input placeholder="1 · What I built + link" value={f[`rb-${cl.id}`] ?? ""} onChange={set(`rb-${cl.id}`)} />
                      <Input placeholder="2 · What it is for (one sentence)" value={f[`rp-${cl.id}`] ?? ""} onChange={set(`rp-${cl.id}`)} />
                      <Input placeholder="3 · What I need from you" value={f[`rn-${cl.id}`] ?? ""} onChange={set(`rn-${cl.id}`)} />
                      <Input placeholder="4 · Tokens spent" value={f[`rt-${cl.id}`] ?? ""} onChange={set(`rt-${cl.id}`)} />
                      <Input placeholder="5 · What this version cannot do" value={f[`rc-${cl.id}`] ?? ""} onChange={set(`rc-${cl.id}`)} />
                      <Button size="sm" disabled={busy === cl.id} onClick={() => run(cl.id, () => api("report", { claimId: cl.id, built: f[`rb-${cl.id}`] ?? "", purpose: f[`rp-${cl.id}`] ?? "", needsFromOwner: f[`rn-${cl.id}`] ?? "", tokensSpent: f[`rt-${cl.id}`] ?? "", cannotDo: f[`rc-${cl.id}`] ?? "" }))}>Submit report</Button>
                    </div>
                  ) : null}
                </div>
              ))}
              {data.pendingReports.length ? (
                <>
                  <h3 className="mt-6 font-bold">Reports awaiting your review (your campaigns)</h3>
                  {data.pendingReports.map((rep) => (
                    <div key={rep.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                      <p className="text-sm">{rep.claim.task.title} — {rep.built} <span className="text-muted-foreground">· pays ${(rep.claim.task.bountyCents / 100).toFixed(2)} from the pool</span></p>
                      <Button size="sm" disabled={busy === rep.id} onClick={() => run(rep.id, () => api("approve-report", { reportId: rep.id }))}>Approve &amp; pay</Button>
                    </div>
                  ))}
                </>
              ) : null}
              {data.ledger.length ? (
                <p className={note}>Ledger: {data.ledger.map((l) => `${l.kind} $${(l.amountCents / 100).toFixed(2)}`).join(" · ")}</p>
              ) : null}
            </section>
          ) : null}

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <section className={card}>
              <h2 className={h2}>Meme wall</h2>
              <p className={note}>Submit for review. Nothing posts anywhere from this build.</p>
              {t ? (
                <div className="mt-4 space-y-3">
                  <Input placeholder="Image URL" value={f.memeUrl ?? ""} onChange={set("memeUrl")} />
                  <Input placeholder="Caption" value={f.memeCap ?? ""} onChange={set("memeCap")} />
                  <Button size="sm" disabled={busy === "meme"} onClick={() => run("meme", () => api("meme", { imageUrl: f.memeUrl ?? "", caption: f.memeCap ?? "" }))}>Submit meme</Button>
                  {data.memes.map((m) => <p key={m.id} className="text-sm text-muted-foreground">{m.caption || m.imageUrl} · {m.status}</p>)}
                </div>
              ) : null}
            </section>
            <section className={card}>
              <h2 className={h2}>Post queue</h2>
              <p className={note}>Approvals only change record status; they never publish.</p>
              {t ? (
                <div className="mt-4 space-y-3">
                  <Input placeholder="Post caption" value={f.postCap ?? ""} onChange={set("postCap")} />
                  <Input placeholder="Link (optional)" value={f.postLink ?? ""} onChange={set("postLink")} />
                  <Button size="sm" disabled={busy === "post"} onClick={() => run("post", () => api("post", { caption: f.postCap ?? "", link: f.postLink ?? "" }))}>Queue post</Button>
                  {data.posts.map((p) => <p key={p.id} className="text-sm text-muted-foreground">{p.caption} · {p.status}</p>)}
                </div>
              ) : null}
            </section>
          </div>
        </section>
        <SiteFooter />
      </div>
    </main>
  );
}
