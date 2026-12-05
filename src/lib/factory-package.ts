import { timingSafeEqual } from "node:crypto";

/**
 * ─── FACTORY PACKAGE — pure rules ──────────────────────────────────
 *
 * The public /factory page offers a business owner one input — their
 * website (Dave, 2026-12-04): "enter your website, get a complete
 * package ready for a Space and Muse to take over." A Website
 * Sniper deep-research pass over that site produces the package: a
 * Research Dossier, a filled Factory config (the Factory Template's
 * CONFIG-FORMAT), the takeover steps, and a tourable replica preview
 * of the Space the package builds. This module is the pure half —
 * no db, no "server-only" — so the rules are unit-testable
 * (factory-package.test.ts) and the page's form can mirror them.
 * The server half (factory-package-server.ts) writes the rows and
 * works the executor's claim/complete doors.
 *
 * The row is the queue AND the result store: it lands with status
 * "pending", the factory-package executor claims it through the
 * secret-gated handoff doors (/api/factory/handoff), and the
 * finished package is written back onto the same row. The page
 * polls by the row's per-request token — issued exactly once, at
 * submit. The package is viewed on the page by token, never emailed.
 *
 * The package is LOCKED until bought (Dave, 2026-12-04): the page
 * view (publicPackageView) serves a preview — dossier surface,
 * replica, config table of contents — and withholds the config
 * values and the YAML prompt server-side until the row's unlocked
 * flag is set through the handoff unlock door after a verified
 * purchase.
 *
 * Honesty rules (Factory Template Fixture 3, enforced mechanically):
 *  - Every config.profile field carries a profileSources record —
 *    kind "sniper" (sourced from the business's own site by the
 *    research pass), "owner", or "placeholder". A fact the site
 *    doesn't state is a bracketed placeholder, never invented.
 *  - The replica preview MIRRORS the config: its command labels are
 *    the config's commands, its crew is the config's crew, its
 *    items are the config's items. A preview that drifts from the
 *    config fails validation.
 *  - Item prices appear only where the site states them; otherwise
 *    the price is null and the source says so.
 */

/** A claimed package row becomes claimable again once its lease is this old. */
export const PACKAGE_CLAIM_LEASE_MS = 30 * 60 * 1000;

/**
 * The package unlock (Dave, 2026-12-04): the preview is free — the
 * dossier summary, headline facts, and the replica — but the
 * build-ready config + YAML prompt unlock ONLY on buying. The
 * checkout is the "Package Unlock" plan on the Whop product
 * "Muse Factory Package". Mirrored by the twin constants in
 * public/factory/index.html.
 */
export const FACTORY_PACKAGE_CHECKOUT_URL = "https://whop.com/checkout/plan_9eUMaZqz9f8lU";
export const FACTORY_PACKAGE_PRICE_LABEL = "$99 one-time";

/**
 * The takeover steps a LOCKED package serves instead of the real
 * ones: what buying unlocks and how takeover works after unlock —
 * generic on purpose, they carry none of the package's contents.
 */
export const LOCKED_TAKEOVER_STEPS: string[] = [
  "Unlock the package — one purchase releases the full build-ready config, the YAML prompt your Muse consumes, and your real takeover steps, right here on this page.",
  "Hand the unlocked package to your Muse — the config is the complete input for the build: every fact with its source, every item with its price.",
  "Your Muse builds your Space from the config and walks you through clearing the bracketed placeholders in one sitting.",
  "Your crew of one-tap commands starts running your marketing with you.",
];

/** The complete door refuses result payloads above this size. */
export const MAX_PACKAGE_RESULT_JSON_CHARS = 256 * 1024;

/** The 18 canonical profile fields (Factory Template CONFIG-FORMAT §3). */
export const PROFILE_FIELDS = [
  "name",
  "website",
  "socialLinks",
  "city",
  "territory",
  "offeringText",
  "priceRange",
  "hours",
  "locations",
  "groupWorkAvailable",
  "groupWorkNotes",
  "orderingLink",
  "brandColors",
  "brandHashtag",
  "slogan",
  "personality",
  "targetCustomers",
  "goals",
] as const;

export type ProfileField = (typeof PROFILE_FIELDS)[number];

export type SourceKind = "sniper" | "owner" | "placeholder";

export interface ProfileSource {
  kind: SourceKind;
  ref: string;
}

/* ─── Intake ─────────────────────────────────────────────────────── */

export interface FactoryPackageInput {
  website?: unknown;
  googleBusinessProfile?: unknown;
}

export interface NormalizedFactoryPackageInput {
  website: string;
  googleBusinessProfile: string | null;
}

export type PackageInputValidation =
  | { ok: true; value: NormalizedFactoryPackageInput }
  | { ok: false; error: string };

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Normalize a visitor-supplied URL: a schemeless host gets https://,
 * the result must be http(s) with a dotted host. Anything else is
 * refused — the research pass fetches this URL, so it has to be a
 * real public web address.
 */
export function normalizePublicUrl(raw: unknown): string | null {
  let text = trimmed(raw);
  if (!text || text.length > 1000) return null;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(text)) text = `https://${text}`;
  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (!parsed.hostname.includes(".")) return null;
  return parsed.toString();
}

export function validatePackageInput(body: FactoryPackageInput): PackageInputValidation {
  const website = normalizePublicUrl(body?.website);
  if (!website) {
    return { ok: false, error: "Add your business website — the research starts there." };
  }
  let googleBusinessProfile: string | null = null;
  if (trimmed(body?.googleBusinessProfile)) {
    googleBusinessProfile = normalizePublicUrl(body?.googleBusinessProfile);
    if (!googleBusinessProfile) {
      return {
        ok: false,
        error: "That Google Business Profile link does not look right — check it, or leave it blank.",
      };
    }
  }
  return { ok: true, value: { website, googleBusinessProfile } };
}

/* ─── The package (executor write-back) ──────────────────────────── */

export interface DossierRating {
  value: number;
  reviewCount: number;
  source: string;
}

export interface DossierFact {
  field: string;
  value: string;
  status: "verified" | "not_verified";
  source: string;
}

export interface FactoryDossier {
  businessName: string;
  website: string;
  city: string;
  trade: string;
  summary: string;
  services: string[];
  hours: string | null;
  phone: string | null;
  rating: DossierRating | null;
  reviewEvidence: { quote: string; source: string }[];
  competitors: { name: string; note: string; source: string }[];
  photos: { url: string; note: string }[];
  facts: DossierFact[];
  researchNotes: string;
}

export type FactoryProfile = Record<ProfileField, string | boolean | null>;
export type FactoryProfileSources = Record<ProfileField, ProfileSource>;

export interface FactoryItem {
  name: string;
  price: number | string | null;
  category: string;
  description: string;
  source: string;
}

export interface FactoryCommand {
  slot: string;
  label: string;
  generator: string;
}

export interface FactoryCrewSeat {
  seat: string;
  name: string;
  owns: string;
}

export interface FactoryConfig {
  profile: FactoryProfile;
  profileSources: FactoryProfileSources;
  items: FactoryItem[];
  commands: FactoryCommand[];
  crew: FactoryCrewSeat[];
}

export interface SpacePreviewItem {
  name: string;
  price: string | null;
}

export interface SpacePreview {
  businessName: string;
  city: string;
  offeringLine: string;
  brandColors: string;
  brandHashtag: string;
  items: SpacePreviewItem[];
  commands: string[];
  crew: FactoryCrewSeat[];
  localFacts: { label: string; value: string; source: string }[];
}

/* ─── Opus review (Dave, 2026-12-04) ────────────────────────────── */

/**
 * The Opus review: after the Sniper research builds the package,
 * an Opus pass over dossier+config scores build-readiness and
 * flags weaknesses. HARD RULE: the review can only comment, flag,
 * score, and suggest — it can NEVER alter a sourced fact. It is
 * stored ALONGSIDE the config, never inside it; the config is
 * byte-identical with or without the review. A package never
 * blocks on its review: a failed review completes with
 * opusReview null and a note in the dossier's researchNotes.
 */
export interface OpusReviewFinding {
  severity: "high" | "medium" | "low";
  area: string;
  note: string;
}

export interface OpusReviewSuggestion {
  area: string;
  suggestion: string;
}

export interface OpusReview {
  model: string;
  reviewedAt: string;
  score: number;
  summary: string;
  findings: OpusReviewFinding[];
  suggestions: OpusReviewSuggestion[];
  topImprovement: string;
}

/**
 * What the page view serves of the review. The score, summary,
 * top improvement, and findings COUNT are the for-effect layer —
 * visible above the lock. The full findings + suggestions lists
 * are null while locked and served only on unlock.
 */
export interface OpusReviewView {
  model: string;
  reviewedAt: string;
  score: number;
  summary: string;
  topImprovement: string;
  findingsCount: number;
  findings: OpusReviewFinding[] | null;
  suggestions: OpusReviewSuggestion[] | null;
}

export function opusReviewView(review: OpusReview | null, locked: boolean): OpusReviewView | null {
  if (!review) return null;
  return {
    model: review.model,
    reviewedAt: review.reviewedAt,
    score: review.score,
    summary: review.summary,
    topImprovement: review.topImprovement,
    findingsCount: review.findings.length,
    findings: locked ? null : review.findings,
    suggestions: locked ? null : review.suggestions,
  };
}

/* ─── The stack (Addition C, Dave, 2026-12-04) ──────────────────── */

/**
 * The stack the unlock buys into — static delivery copy, attached
 * to the UNLOCKED view (never stored per-package, never a fact
 * about the visitor's business): the model/agent stack the
 * member's Muse works with (Opus, Fable, Codex), wholesale
 * tokens through the house route on the member's own key setup,
 * the P&R engine wired in, and the Muse Mail + Meta lanes —
 * plus the complimentary Thank You Engine Space bundled with the
 * package. Honesty rules: no savings percentages, no invented
 * prices or entitlements, no claim that tokens are free —
 * wholesale means wholesale. Access runs through the standard
 * member onboarding / BYOK saves; nothing here invents an
 * entitlement mechanism.
 */
export interface FactoryStackBenefit {
  title: string;
  body: string;
}

export interface FactoryStack {
  heading: string;
  benefits: FactoryStackBenefit[];
  complimentarySpace: { name: string; note: string };
}

export const FACTORY_STACK: FactoryStack = {
  heading: "Your stack",
  benefits: [
    {
      title: "Opus — review + heavy reasoning",
      body: "The review in this package, and the heavy reasoning your Muse can call on when a job needs depth.",
    },
    {
      title: "Fable — in the same stack",
      body: "Fable rides in the same model stack for fast, creative passes alongside Opus.",
    },
    {
      title: "Codex — builds",
      body: "Codex does build work alongside your Muse when a job calls for a second pair of hands.",
    },
    {
      title: "Wholesale tokens",
      body: "Your own key setup buys tokens at wholesale through the house route — not retail API list prices. Wholesale means wholesale: your keys, your accounts, your costs.",
    },
    {
      title: "The Plunder & Riffle engine, wired in",
      body: "Every creative your Space makes comes from the P&R engine through your bridge connection — the engine is the sauce; your Muse runs it.",
    },
    {
      title: "Muse Mail + Meta lanes",
      body: "Muse Mail and the direct Facebook/Instagram lanes connect through onboarding — outreach and posts run on your own accounts, with your approval on each item.",
    },
  ],
  complimentarySpace: {
    name: "Thank You Engine",
    note: "A complimentary Space, bundled with this package: your Muse installs the Thank You Engine kit as your first working Space. Send is the free lane — thank-yous to your own customers, your first win the same day.",
  },
};

/* ─── Onboarding (the full delivery, Dave, 2026-12-04) ──────────── */

export interface OnboardingStep {
  title: string;
  body: string;
}

export interface FactoryOnboarding {
  steps: OnboardingStep[];
  placeholderFields: ProfileField[];
}

/** The config's placeholder fields, in canonical PROFILE_FIELDS order. */
export function placeholderFieldsOf(config: FactoryConfig): ProfileField[] {
  return PROFILE_FIELDS.filter((field) => config.profileSources[field].kind === "placeholder");
}

/**
 * The per-business takeover onboarding, generated FROM the config
 * in the shape of the Factory Template kit's ONBOARDING.md. The
 * killer detail is step 6: it enumerates THIS business's actual
 * placeholder fields by name — the exact fields the owner must
 * supply because their site didn't state them. Deterministic: the
 * same config always produces the same onboarding.
 */
export function buildOnboarding(config: FactoryConfig): FactoryOnboarding {
  const name = String(config.profile.name ?? "your business");
  const placeholders = placeholderFieldsOf(config);
  const firstCommand = config.commands[0]?.label ?? "your first command";
  const placeholderBody = placeholders.length
    ? `Your site didn't state these, so they are bracketed placeholders in your config: ${placeholders.join(", ")}. ` +
      `Clear each one with the real fact in one sitting with your Muse — until then, any output that touches a placeholder field says so instead of guessing.`
    : `Good news: this config has no placeholders — every field came in sourced from your site or your own input. Nothing to clear before the build.`;
  const steps: OnboardingStep[] = [
    {
      title: "Save the package into your Muse workspace",
      body: `Copy the full config (the YAML in this package) into your Muse workspace as ${name}'s Factory config. This file is the single source the build runs from — keep the original package somewhere safe as the record of what the research found.`,
    },
    {
      title: "Install the skills bundle",
      body: "Install the Factory skills bundle that ships with the template (the kit's SKILLS.md list) so your Muse runs every command the same way the package specifies — research, creatives through the engine, outreach drafts, and the approval gates.",
    },
    {
      title: "Install your complimentary Space — Thank You Engine",
      body: "This package includes a complimentary Space: the Thank You Engine. Your Muse installs its kit as your first working Space — Send is the free lane, so your first thank-yous to your own customers can go out the same day, before your own Space is even built.",
    },
    {
      title: "Connect the P&R bridge and verify",
      body: "Connect your Muse to the Plunder & Riffle bridge and verify the connection answers before anything is built on top of it. Every creative in your Space is made by the engine through this connection — never generated inside the Space itself.",
    },
    {
      title: "Connect Muse Mail",
      body: "Connect Muse Mail so outreach your Space drafts can be sent from your own mailbox — only ever after you approve each message, word for word. Drafts wait for your yes; nothing sends itself.",
    },
    {
      title: "Connect your socials",
      body: "Connect your Facebook Page and Instagram for direct posting. TikTok, YouTube, and X stay manual lanes until a real connection exists — your Space tracks them as manual and never pretends a post went out.",
    },
    {
      title: "Fill the placeholders",
      body: placeholderBody,
    },
    {
      title: "Build the Space from the config",
      body: `Your Muse builds your Space from the config: your profile, your items, your ten commands, and your crew — the same Space you toured in the preview, now live and loaded with your facts.`,
    },
    {
      title: "Run your first-win command",
      body: `Start with ${firstCommand} — the fastest command in your grid to a visible result. One real output in your Vault on day one beats a week of setup polish.`,
    },
    {
      title: "Set the executor cadence",
      body: "Your Space queues the slow work (creatives, research, outreach drafts) and an executor drains the queues on a cadence — every 15 minutes is the house standard. Nothing slow ever runs inside a tap.",
    },
    {
      title: "Keep the handover record",
      body: "Note what was connected, what was verified live, and which placeholders remain open. The record is what lets any future session pick your Factory up exactly where you left it.",
    },
  ];
  return { steps, placeholderFields: placeholders };
}

export interface FactoryPackageResult {
  dossier: FactoryDossier;
  config: FactoryConfig;
  configYaml: string;
  spacePreview: SpacePreview;
  takeoverSteps: string[];
  opusReview: OpusReview | null;
  onboarding: FactoryOnboarding | null;
}

export type PackageResultValidation =
  | { ok: true; value: FactoryPackageResult }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function cappedText(value: unknown, max: number): string {
  return trimmed(value).slice(0, max);
}

function requiredText(value: unknown, max: number): string {
  const text = cappedText(value, max);
  return text;
}

function httpUrl(value: unknown): string {
  const raw = trimmed(value);
  if (!raw || raw.length > 1000) return "";
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function fail(error: string): PackageResultValidation {
  return { ok: false, error };
}

/**
 * Validate the executor's package before it is stored. The dossier
 * must name the business and carry its sourced facts; the config
 * must satisfy Fixture 3 (every profile field sourced); the
 * preview must mirror the config; the takeover steps must be a
 * real, plain-language list. Anything malformed fails the whole
 * package rather than landing half a package on the page.
 */
export function validateFactoryPackageResult(value: unknown): PackageResultValidation {
  if (!isRecord(value)) return fail("Result is not an object.");
  const root = value as Record<string, unknown>;

  /* dossier */
  if (!isRecord(root.dossier)) return fail("Result is missing its dossier.");
  const d = root.dossier;
  const dossier: FactoryDossier = {
    businessName: requiredText(d.businessName, 160),
    website: requiredText(d.website, 1000),
    city: requiredText(d.city, 160),
    trade: requiredText(d.trade, 120),
    summary: requiredText(d.summary, 2000),
    services: [],
    hours: d.hours == null ? null : cappedText(d.hours, 300) || null,
    phone: d.phone == null ? null : cappedText(d.phone, 80) || null,
    rating: null,
    reviewEvidence: [],
    competitors: [],
    photos: [],
    facts: [],
    researchNotes: cappedText(d.researchNotes, 2000),
  };
  if (!dossier.businessName) return fail("Dossier is missing the business name.");
  if (!dossier.city) return fail("Dossier is missing the city.");
  if (!dossier.summary) return fail("Dossier summary is empty.");

  const servicesRaw = Array.isArray(d.services) ? d.services : [];
  if (servicesRaw.length > 12) return fail("Too many dossier services (max 12).");
  for (const entry of servicesRaw) {
    const name = cappedText(entry, 160);
    if (!name) return fail("A dossier service is empty.");
    dossier.services.push(name);
  }

  if (d.rating != null) {
    if (!isRecord(d.rating)) return fail("Dossier rating is not an object.");
    const value = typeof d.rating.value === "number" ? d.rating.value : NaN;
    const reviewCount = typeof d.rating.reviewCount === "number" ? Math.round(d.rating.reviewCount) : NaN;
    const source = cappedText(d.rating.source, 300);
    if (!Number.isFinite(value) || value < 0 || value > 5) return fail("Dossier rating value is outside 0..5.");
    if (!Number.isFinite(reviewCount) || reviewCount < 0) return fail("Dossier rating reviewCount is invalid.");
    if (!source) return fail("Dossier rating has no source.");
    dossier.rating = { value, reviewCount, source };
  }

  const evidenceRaw = Array.isArray(d.reviewEvidence) ? d.reviewEvidence : [];
  if (evidenceRaw.length > 6) return fail("Too much review evidence (max 6).");
  for (const entry of evidenceRaw) {
    if (!isRecord(entry)) return fail("A review evidence entry is not an object.");
    const quote = cappedText(entry.quote, 400);
    const source = cappedText(entry.source, 300);
    if (!quote || !source) return fail("A review evidence entry is missing its quote or source.");
    dossier.reviewEvidence.push({ quote, source });
  }

  const competitorsRaw = Array.isArray(d.competitors) ? d.competitors : [];
  if (competitorsRaw.length > 8) return fail("Too many competitors (max 8).");
  for (const entry of competitorsRaw) {
    if (!isRecord(entry)) return fail("A competitor entry is not an object.");
    const name = cappedText(entry.name, 160);
    const note = cappedText(entry.note, 400);
    const source = cappedText(entry.source, 300);
    if (!name || !source) return fail("A competitor entry is missing its name or source.");
    dossier.competitors.push({ name, note, source });
  }

  const photosRaw = Array.isArray(d.photos) ? d.photos : [];
  if (photosRaw.length > 8) return fail("Too many dossier photos (max 8).");
  for (const entry of photosRaw) {
    if (!isRecord(entry)) return fail("A photo entry is not an object.");
    const url = httpUrl(entry.url);
    if (!url) return fail("A dossier photo URL is not an http(s) URL.");
    dossier.photos.push({ url, note: cappedText(entry.note, 200) });
  }

  const factsRaw = Array.isArray(d.facts) ? d.facts : [];
  if (factsRaw.length > 24) return fail("Too many dossier facts (max 24).");
  for (const entry of factsRaw) {
    if (!isRecord(entry)) return fail("A dossier fact is not an object.");
    const field = cappedText(entry.field, 80);
    const factValue = cappedText(entry.value, 600);
    const source = cappedText(entry.source, 300);
    if (!field || !factValue || !source) return fail("A dossier fact is missing its field, value, or source.");
    if (entry.status !== "verified" && entry.status !== "not_verified") {
      return fail("A dossier fact has an invalid status.");
    }
    dossier.facts.push({ field, value: factValue, status: entry.status, source });
  }

  /* config — Fixture 3: every profile field carries a source record */
  if (!isRecord(root.config)) return fail("Result is missing its config.");
  const c = root.config;
  if (!isRecord(c.profile)) return fail("Config is missing its profile.");
  if (!isRecord(c.profileSources)) return fail("Config is missing its profileSources.");

  const profile = {} as FactoryProfile;
  const profileSources = {} as FactoryProfileSources;
  for (const field of PROFILE_FIELDS) {
    const rawValue = (c.profile as Record<string, unknown>)[field];
    if (rawValue !== null && rawValue !== undefined && typeof rawValue !== "string" && typeof rawValue !== "boolean") {
      return fail(`Config profile field "${field}" has an invalid value.`);
    }
    const v = rawValue === undefined ? null : rawValue;
    if (typeof v === "string" && v.length > 2000) return fail(`Config profile field "${field}" is too long.`);
    profile[field] = v as string | boolean | null;

    const rawSource = (c.profileSources as Record<string, unknown>)[field];
    if (!isRecord(rawSource)) return fail(`Config profile field "${field}" has no source record.`);
    if (rawSource.kind !== "sniper" && rawSource.kind !== "owner" && rawSource.kind !== "placeholder") {
      return fail(`Config profile field "${field}" has an invalid source kind.`);
    }
    const ref = cappedText(rawSource.ref, 400);
    if (!ref) return fail(`Config profile field "${field}" has an empty source ref.`);
    profileSources[field] = { kind: rawSource.kind, ref };
  }

  const itemsRaw = Array.isArray(c.items) ? c.items : [];
  if (itemsRaw.length > 30) return fail("Too many config items (max 30).");
  const items: FactoryItem[] = [];
  for (const entry of itemsRaw) {
    if (!isRecord(entry)) return fail("A config item is not an object.");
    const name = cappedText(entry.name, 160);
    const source = cappedText(entry.source, 300);
    if (!name) return fail("A config item is missing its name.");
    if (!source) return fail(`Config item "${name}" has no source.`);
    let price: number | string | null = null;
    if (typeof entry.price === "number") {
      if (!Number.isFinite(entry.price) || entry.price < 0) return fail(`Config item "${name}" has an invalid price.`);
      price = entry.price;
    } else if (typeof entry.price === "string") {
      price = cappedText(entry.price, 40) || null;
    } else if (entry.price !== null && entry.price !== undefined) {
      return fail(`Config item "${name}" has an invalid price.`);
    }
    items.push({
      name,
      price,
      category: cappedText(entry.category, 80),
      description: cappedText(entry.description, 400),
      source,
    });
  }

  const commandsRaw = Array.isArray(c.commands) ? c.commands : [];
  if (commandsRaw.length !== 10) return fail("Config must carry exactly 10 commands.");
  const commands: FactoryCommand[] = [];
  const seenSlots = new Set<string>();
  for (const entry of commandsRaw) {
    if (!isRecord(entry)) return fail("A config command is not an object.");
    const slot = cappedText(entry.slot, 60);
    const label = cappedText(entry.label, 80);
    const generator = cappedText(entry.generator, 80);
    if (!slot || !label || !generator) return fail("A config command is missing its slot, label, or generator.");
    if (seenSlots.has(slot)) return fail(`Duplicate command slot "${slot}".`);
    seenSlots.add(slot);
    commands.push({ slot, label, generator });
  }

  const crewRaw = Array.isArray(c.crew) ? c.crew : [];
  if (crewRaw.length < 1 || crewRaw.length > 12) return fail("Config crew must carry 1..12 seats.");
  const crew: FactoryCrewSeat[] = [];
  for (const entry of crewRaw) {
    if (!isRecord(entry)) return fail("A crew entry is not an object.");
    const seat = cappedText(entry.seat, 60);
    const name = cappedText(entry.name, 80);
    const owns = cappedText(entry.owns, 200);
    if (!seat || !name || !owns) return fail("A crew entry is missing its seat, name, or owns.");
    crew.push({ seat, name, owns });
  }

  const config: FactoryConfig = { profile, profileSources, items, commands, crew };

  const configYaml = typeof root.configYaml === "string" ? root.configYaml : "";
  if (!configYaml.trim()) return fail("Result is missing its configYaml.");
  if (configYaml.length > 64 * 1024) return fail("configYaml is too large.");

  /* spacePreview — must mirror the config */
  if (!isRecord(root.spacePreview)) return fail("Result is missing its spacePreview.");
  const p = root.spacePreview;
  const preview: SpacePreview = {
    businessName: requiredText(p.businessName, 160),
    city: requiredText(p.city, 160),
    offeringLine: requiredText(p.offeringLine, 300),
    brandColors: cappedText(p.brandColors, 200),
    brandHashtag: cappedText(p.brandHashtag, 80),
    items: [],
    commands: [],
    crew: [],
    localFacts: [],
  };
  if (!preview.businessName) return fail("Preview is missing the business name.");
  if (!preview.offeringLine) return fail("Preview is missing its offering line.");
  if (preview.businessName !== String(profile.name ?? "")) {
    return fail("Preview business name does not mirror the config profile name.");
  }
  if (preview.city !== String(profile.city ?? "")) {
    return fail("Preview city does not mirror the config profile city.");
  }
  if (preview.brandColors !== String(profile.brandColors ?? "")) {
    return fail("Preview brand colors do not mirror the config profile.");
  }
  if (preview.brandHashtag !== String(profile.brandHashtag ?? "")) {
    return fail("Preview brand hashtag does not mirror the config profile.");
  }

  const previewCommandsRaw = Array.isArray(p.commands) ? p.commands : [];
  if (previewCommandsRaw.length !== commands.length) {
    return fail("Preview commands do not mirror the config commands.");
  }
  for (let i = 0; i < commands.length; i++) {
    const label = cappedText(previewCommandsRaw[i], 80);
    if (label !== commands[i].label) return fail("Preview commands do not mirror the config commands.");
    preview.commands.push(label);
  }

  const previewCrewRaw = Array.isArray(p.crew) ? p.crew : [];
  if (previewCrewRaw.length !== crew.length) return fail("Preview crew does not mirror the config crew.");
  for (let i = 0; i < crew.length; i++) {
    if (!isRecord(previewCrewRaw[i])) return fail("A preview crew entry is not an object.");
    const seat = cappedText(previewCrewRaw[i].seat, 60);
    const name = cappedText(previewCrewRaw[i].name, 80);
    const owns = cappedText(previewCrewRaw[i].owns, 200);
    if (seat !== crew[i].seat || name !== crew[i].name || owns !== crew[i].owns) {
      return fail("Preview crew does not mirror the config crew.");
    }
    preview.crew.push({ seat, name, owns });
  }

  const previewItemsRaw = Array.isArray(p.items) ? p.items : [];
  if (previewItemsRaw.length !== items.length) return fail("Preview items do not mirror the config items.");
  for (let i = 0; i < items.length; i++) {
    if (!isRecord(previewItemsRaw[i])) return fail("A preview item is not an object.");
    const name = cappedText(previewItemsRaw[i].name, 160);
    if (name !== items[i].name) return fail("Preview items do not mirror the config items.");
    let price: string | null = null;
    const rawPrice = previewItemsRaw[i].price;
    if (typeof rawPrice === "string") price = cappedText(rawPrice, 40) || null;
    else if (rawPrice !== null && rawPrice !== undefined) return fail("A preview item has an invalid price.");
    const configPrice = items[i].price;
    if (configPrice === null && price !== null) return fail("Preview shows a price the config does not carry.");
    if (typeof configPrice === "string" && price !== configPrice) {
      return fail("Preview item price does not mirror the config item price.");
    }
    if (typeof configPrice === "number" && price !== String(configPrice) && price !== `$${configPrice}`) {
      return fail("Preview item price does not mirror the config item price.");
    }
    preview.items.push({ name, price });
  }

  const localFactsRaw = Array.isArray(p.localFacts) ? p.localFacts : [];
  if (localFactsRaw.length > 12) return fail("Too many preview local facts (max 12).");
  for (const entry of localFactsRaw) {
    if (!isRecord(entry)) return fail("A preview local fact is not an object.");
    const label = cappedText(entry.label, 120);
    const factValue = cappedText(entry.value, 400);
    const source = cappedText(entry.source, 300);
    if (!label || !factValue || !source) return fail("A preview local fact is missing its label, value, or source.");
    preview.localFacts.push({ label, value: factValue, source });
  }

  /* takeover steps */
  const stepsRaw = Array.isArray(root.takeoverSteps) ? root.takeoverSteps : [];
  if (stepsRaw.length < 3 || stepsRaw.length > 10) return fail("Takeover steps must be 3..10 plain steps.");
  const takeoverSteps: string[] = [];
  for (const entry of stepsRaw) {
    const step = cappedText(entry, 300);
    if (!step) return fail("A takeover step is empty.");
    takeoverSteps.push(step);
  }

  /* opusReview — optional (a package never blocks on its review,
     and packages stored before the review existed carry none).
     When present it is validated on its own bounds; it is data
     ABOUT the package and can never reach into the config. */
  let opusReview: OpusReview | null = null;
  if (root.opusReview != null) {
    if (!isRecord(root.opusReview)) return fail("opusReview is not an object.");
    const r = root.opusReview;
    const model = cappedText(r.model, 80);
    const reviewedAt = cappedText(r.reviewedAt, 40);
    const summary = cappedText(r.summary, 1200);
    const topImprovement = cappedText(r.topImprovement, 400);
    const score = typeof r.score === "number" ? r.score : NaN;
    if (!model) return fail("opusReview is missing its model.");
    if (!reviewedAt) return fail("opusReview is missing its reviewedAt.");
    if (!Number.isFinite(score) || score < 0 || score > 100) return fail("opusReview score is outside 0..100.");
    if (!summary) return fail("opusReview summary is empty.");
    if (!topImprovement) return fail("opusReview is missing its topImprovement.");
    const findingsRaw = Array.isArray(r.findings) ? r.findings : [];
    if (findingsRaw.length > 12) return fail("Too many opusReview findings (max 12).");
    const findings: OpusReviewFinding[] = [];
    for (const entry of findingsRaw) {
      if (!isRecord(entry)) return fail("An opusReview finding is not an object.");
      if (entry.severity !== "high" && entry.severity !== "medium" && entry.severity !== "low") {
        return fail("An opusReview finding has an invalid severity.");
      }
      const area = cappedText(entry.area, 80);
      const note = cappedText(entry.note, 400);
      if (!area || !note) return fail("An opusReview finding is missing its area or note.");
      findings.push({ severity: entry.severity, area, note });
    }
    const suggestionsRaw = Array.isArray(r.suggestions) ? r.suggestions : [];
    if (suggestionsRaw.length > 12) return fail("Too many opusReview suggestions (max 12).");
    const suggestions: OpusReviewSuggestion[] = [];
    for (const entry of suggestionsRaw) {
      if (!isRecord(entry)) return fail("An opusReview suggestion is not an object.");
      const area = cappedText(entry.area, 80);
      const suggestion = cappedText(entry.suggestion, 400);
      if (!area || !suggestion) return fail("An opusReview suggestion is missing its area or suggestion.");
      suggestions.push({ area, suggestion });
    }
    opusReview = { model, reviewedAt, score: Math.round(score), summary, findings, suggestions, topImprovement };
  }

  /* onboarding — optional for stored packages that predate it.
     When present: steps carry title + body, placeholderFields
     must equal the config's actual placeholder fields exactly,
     and the placeholder step must enumerate them by name. */
  let onboarding: FactoryOnboarding | null = null;
  if (root.onboarding != null) {
    if (!isRecord(root.onboarding)) return fail("onboarding is not an object.");
    const o = root.onboarding;
    const stepsRaw = Array.isArray(o.steps) ? o.steps : [];
    if (stepsRaw.length < 3 || stepsRaw.length > 12) return fail("Onboarding steps must be 3..12.");
    const steps: OnboardingStep[] = [];
    for (const entry of stepsRaw) {
      if (!isRecord(entry)) return fail("An onboarding step is not an object.");
      const title = cappedText(entry.title, 120);
      const body = cappedText(entry.body, 900);
      if (!title || !body) return fail("An onboarding step is missing its title or body.");
      steps.push({ title, body });
    }
    const expectedPlaceholders = placeholderFieldsOf(config);
    const declaredRaw = Array.isArray(o.placeholderFields) ? o.placeholderFields : null;
    if (!declaredRaw) return fail("onboarding is missing its placeholderFields.");
    const declared = declaredRaw.map((f) => cappedText(f, 40));
    if (JSON.stringify(declared) !== JSON.stringify(expectedPlaceholders)) {
      return fail("onboarding placeholderFields do not match the config's placeholder fields.");
    }
    const placeholderStep = steps.find((s) => /placeholder/i.test(s.title));
    if (!placeholderStep) return fail("Onboarding has no placeholder step.");
    if (expectedPlaceholders.length === 0) {
      if (!/no placeholders/i.test(placeholderStep.body)) {
        return fail("Onboarding placeholder step must say there are no placeholders when the config has none.");
      }
    } else {
      for (const field of expectedPlaceholders) {
        if (!placeholderStep.body.includes(field)) {
          return fail(`Onboarding placeholder step does not enumerate "${field}".`);
        }
      }
    }
    onboarding = { steps, placeholderFields: expectedPlaceholders };
  }

  const result: FactoryPackageResult = {
    dossier,
    config,
    configYaml,
    spacePreview: preview,
    takeoverSteps,
    opusReview,
    onboarding,
  };
  if (JSON.stringify(result).length > MAX_PACKAGE_RESULT_JSON_CHARS) {
    return fail("Result is too large to store.");
  }
  return { ok: true, value: result };
}

/* ─── Page view ──────────────────────────────────────────────────── */

export interface PackageRowShape {
  id: string;
  createdAt: Date;
  website: string;
  status: string;
  resultJson: string | null;
  error: string | null;
  completedAt: Date | null;
  unlocked: boolean;
  unlockedAt: Date | null;
  unlockSource: string | null;
}

export type PackageStage = "queued" | "working" | "done" | "failed";

/** One row of the locked config's table of contents: the field NAME
 *  and the KIND of its source — never the value (Dave, 2026-12-04:
 *  preview free, the prompt unlocks only on buying). */
export interface ConfigTocField {
  field: ProfileField;
  sourceKind: SourceKind;
}

export interface ConfigTableOfContents {
  profileFields: ConfigTocField[];
  items: { name: string }[];
  commands: string[];
  crew: string[];
}

export interface PublicPackage {
  id: string;
  stage: PackageStage;
  status: string;
  website: string;
  createdAt: string;
  completedAt: string | null;
  dossier: FactoryDossier | null;
  config: FactoryConfig | null;
  configYaml: string | null;
  configToc: ConfigTableOfContents | null;
  spacePreview: SpacePreview | null;
  takeoverSteps: string[];
  opusReview: OpusReviewView | null;
  onboarding: FactoryOnboarding | null;
  onboardingToc: string[] | null;
  stack: FactoryStack | null;
  locked: boolean;
  unlock: { priceLabel: string; checkoutUrl: string };
  error: string | null;
}

/**
 * The dossier a LOCKED package serves: the showable surface only —
 * business name, city, trade, the summary, the rating, the services
 * list, and competitor NAMES. The sourced fact list, review quotes,
 * photos, and research notes stay behind the lock with the config.
 */
export function previewDossier(dossier: FactoryDossier): FactoryDossier {
  return {
    businessName: dossier.businessName,
    website: dossier.website,
    city: dossier.city,
    trade: dossier.trade,
    summary: dossier.summary,
    services: [...dossier.services],
    hours: null,
    phone: null,
    rating: dossier.rating ? { ...dossier.rating } : null,
    reviewEvidence: [],
    competitors: dossier.competitors.map((c) => ({ name: c.name, note: "", source: "" })),
    photos: [],
    facts: [],
    researchNotes: "",
  };
}

/**
 * The locked config's table of contents: profile field NAMES with
 * each field's source KIND, item names (no prices, no sources),
 * command labels, crew seat names. Nothing here can rebuild the
 * package — it proves the package exists and shows its shape.
 */
export function configTableOfContents(config: FactoryConfig): ConfigTableOfContents {
  return {
    profileFields: PROFILE_FIELDS.map((field) => ({
      field,
      sourceKind: config.profileSources[field].kind,
    })),
    items: config.items.map((item) => ({ name: item.name })),
    commands: config.commands.map((command) => command.label),
    crew: config.crew.map((seat) => seat.seat),
  };
}

/**
 * The promo-code check (Addition D, Dave, 2026-12-04): compares a
 * submitted code against the expected value from the server
 * environment (FACTORY_UNLOCK_CODE) in constant time. FAILS
 * CLOSED: a missing/empty expected value never matches anything,
 * and a non-string submission never matches. The code itself never
 * appears in this file, the page, or any payload — it lives only
 * in the server's environment.
 */
export function promoCodeMatches(submitted: unknown, expected: string | undefined): boolean {
  if (!expected || typeof submitted !== "string" || submitted.length === 0) return false;
  const a = Buffer.from(submitted, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    // still burn a same-length compare so length leaks nothing by timing
    timingSafeEqual(b, b);
    return false;
  }
  return timingSafeEqual(a, b);
}

/**
 * The unlock toggle's pure decision (the handoff unlock door is
 * idempotent both ways): setting the flag to the value it already
 * carries changes nothing and reports alreadyDone; unlockedAt is
 * stamped on the lock→unlock edge and cleared on re-lock.
 */
export function planUnlockChange(
  currentUnlocked: boolean,
  targetUnlocked: boolean,
): { alreadyDone: boolean; unlocked: boolean; stampUnlockedAt: boolean } {
  if (currentUnlocked === targetUnlocked) {
    return { alreadyDone: true, unlocked: currentUnlocked, stampUnlockedAt: false };
  }
  return { alreadyDone: false, unlocked: targetUnlocked, stampUnlockedAt: targetUnlocked };
}

/**
 * The page-facing view of a package row. Never carries the token or
 * the visitor's Google link bookkeeping beyond the site they gave.
 * A stored result that no longer validates reads as no result —
 * the row stays "working" rather than showing a broken package.
 *
 * THE LOCK (Dave, 2026-12-04): until the row is unlocked by a
 * purchase, the view is a PREVIEW — the dossier's showable surface,
 * the full replica preview (the replica IS the preview), a config
 * table of contents with no values, generic unlock steps in place
 * of the real takeover steps, and NO configYaml at all. The full
 * package is served only when row.unlocked is true. The withholding
 * happens here, server-side — the locked values never leave.
 */
export function publicPackageView(row: PackageRowShape): PublicPackage {
  let stage: PackageStage;
  if (row.status === "completed") stage = "done";
  else if (row.status === "failed") stage = "failed";
  else if (row.status === "claimed") stage = "working";
  else stage = "queued";

  let result: FactoryPackageResult | null = null;
  if (row.status === "completed" && row.resultJson) {
    try {
      const parsed = validateFactoryPackageResult(JSON.parse(row.resultJson));
      if (parsed.ok) result = parsed.value;
    } catch {
      /* stored result unreadable — view stays result-less */
    }
  }

  const locked = !row.unlocked;
  const unlock = { priceLabel: FACTORY_PACKAGE_PRICE_LABEL, checkoutUrl: FACTORY_PACKAGE_CHECKOUT_URL };

  if (!result) {
    return {
      id: row.id,
      stage,
      status: row.status,
      website: row.website,
      createdAt: row.createdAt.toISOString(),
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      dossier: null,
      config: null,
      configYaml: null,
      configToc: null,
      spacePreview: null,
      takeoverSteps: [],
      opusReview: null,
      onboarding: null,
      onboardingToc: null,
      stack: null,
      locked,
      unlock,
      error: row.status === "failed" ? row.error : null,
    };
  }

  if (locked) {
    return {
      id: row.id,
      stage,
      status: row.status,
      website: row.website,
      createdAt: row.createdAt.toISOString(),
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      dossier: previewDossier(result.dossier),
      config: null,
      configYaml: null,
      configToc: configTableOfContents(result.config),
      spacePreview: result.spacePreview,
      takeoverSteps: [...LOCKED_TAKEOVER_STEPS],
      /* the review's effect layer rides above the lock; its full
         findings + suggestions stay behind it */
      opusReview: opusReviewView(result.opusReview, true),
      onboarding: null,
      onboardingToc: result.onboarding ? result.onboarding.steps.map((s) => s.title) : null,
      stack: null,
      locked: true,
      unlock,
      error: row.status === "failed" ? row.error : null,
    };
  }

  return {
    id: row.id,
    stage,
    status: row.status,
    website: row.website,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    dossier: result.dossier,
    config: result.config,
    configYaml: result.configYaml,
    configToc: null,
    spacePreview: result.spacePreview,
    takeoverSteps: result.takeoverSteps,
    opusReview: opusReviewView(result.opusReview, false),
    onboarding: result.onboarding,
    onboardingToc: null,
    stack: FACTORY_STACK,
    locked: false,
    unlock,
    error: row.status === "failed" ? row.error : null,
  };
}
