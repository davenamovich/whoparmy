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

export interface FactoryPackageResult {
  dossier: FactoryDossier;
  config: FactoryConfig;
  configYaml: string;
  spacePreview: SpacePreview;
  takeoverSteps: string[];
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

  const result: FactoryPackageResult = { dossier, config, configYaml, spacePreview: preview, takeoverSteps };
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
}

export type PackageStage = "queued" | "working" | "done" | "failed";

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
  spacePreview: SpacePreview | null;
  takeoverSteps: string[];
  error: string | null;
}

/**
 * The page-facing view of a package row. Never carries the token or
 * the visitor's Google link bookkeeping beyond the site they gave.
 * A stored result that no longer validates reads as no result —
 * the row stays "working" rather than showing a broken package.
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

  return {
    id: row.id,
    stage,
    status: row.status,
    website: row.website,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    dossier: result?.dossier ?? null,
    config: result?.config ?? null,
    configYaml: result?.configYaml ?? null,
    spacePreview: result?.spacePreview ?? null,
    takeoverSteps: result?.takeoverSteps ?? [],
    error: row.status === "failed" ? row.error : null,
  };
}
