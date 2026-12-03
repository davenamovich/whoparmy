import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

type Project = ApiResponse<typeof api, "getProjects">["projects"][number];
type Stats = ApiResponse<typeof api, "getScanStats">;
type XIdea = ApiResponse<typeof api, "getXIdeas">["ideas"][number];
type XStats = ApiResponse<typeof api, "getXStats">;

const CATEGORIES = [
  "Free VPS tools",
  "AI agents",
  "API gateways",
  "Automation scripts",
  "Practical bots",
] as const;

type Category = (typeof CATEGORIES)[number];

function difficultyClasses(d: Project["deployDifficulty"]): string {
  switch (d) {
    case "Easy":
      return "border-[var(--green)] text-[var(--green)]";
    case "Medium":
      return "border-[var(--accent)] text-[var(--accent)]";
    case "Hard":
      return "border-[var(--red)] text-[var(--red)]";
  }
}

function MonoLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-[var(--faint)] uppercase">
      {children}
    </span>
  );
}

type AnalysisFacts = {
  stars?: number | "unavailable";
  forks?: number | "unavailable";
  language?: string;
  license?: string;
  archived?: boolean | "unavailable";
  createdAt?: string;
  lastPushedAt?: string;
  openIssues?: number | "unavailable";
  sizeKb?: number | "unavailable";
  hasDescription?: boolean | "unavailable";
  hasReadme?: boolean | "unavailable";
  hasDockerfile?: boolean | "unavailable";
  hasDockerCompose?: boolean | "unavailable";
  topics?: string[] | "unavailable";
};

function parseFacts(raw: string): AnalysisFacts | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AnalysisFacts;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function fmtBool(v: boolean | "unavailable" | undefined): string | null {
  if (v === undefined) return null;
  if (v === "unavailable") return "unavailable";
  return v ? "yes" : "no";
}
function fmtNum(v: number | "unavailable" | undefined): string | null {
  if (v === undefined) return null;
  if (v === "unavailable") return "unavailable";
  return v.toLocaleString();
}
function fmtStr(v: string | undefined): string | null {
  if (!v) return null;
  return v;
}

function verdictClasses(v: NonNullable<Project["analysisVerdict"]>): string {
  switch (v) {
    case "SEND":
      return "border-[var(--green)] text-[var(--green)]";
    case "HOLD":
      return "border-[var(--accent)] text-[var(--accent)]";
    case "SKIP":
      return "border-[var(--border)] text-[var(--dim)]";
    case "NOT_FOUND":
      return "border-[var(--red)] text-[var(--red)]";
  }
}
function verdictLabel(v: NonNullable<Project["analysisVerdict"]>): string {
  return v === "NOT_FOUND" ? "NOT FOUND" : v;
}

function spaceVerdictClasses(v: NonNullable<Project["spaceVerdict"]>): string {
  switch (v) {
    case "SPACE_CANDIDATE":
      return "border-[var(--green)] text-[var(--green)]";
    case "SPACE_IDEA":
      return "border-[var(--accent)] text-[var(--accent)]";
    case "WATCH":
      return "border-[var(--border)] text-[var(--dim)]";
    case "NOT_A_SPACE":
      return "border-[var(--border)] text-[var(--faint)]";
  }
}
function museVerdictClasses(v: NonNullable<Project["museVerdict"]>): string {
  switch (v) {
    case "ADOPT":
      return "border-[var(--green)] text-[var(--green)]";
    case "TAKE-IDEAS":
    case "BUILD SKILL":
    case "EXTEND SKILL":
      return "border-[var(--accent)] text-[var(--accent)]";
    case "TRIAL":
    case "SPACE":
      return "border-[var(--border)] text-[var(--text)]";
    case "SKIP":
      return "border-[var(--border)] text-[var(--faint)]";
  }
}

function overlapRelationLabel(r: Project["museOverlap"][number]["relation"]): string {
  switch (r) {
    case "duplicates":
      return "duplicates";
    case "extends":
      return "extends";
    case "conflicts":
      return "conflicts";
    case "covers":
      return "already covered";
  }
}

function spaceVerdictLabel(v: NonNullable<Project["spaceVerdict"]>): string {
  switch (v) {
    case "SPACE_CANDIDATE":
      return "🚀 SPACE CANDIDATE";
    case "SPACE_IDEA":
      return "💡 SPACE IDEA";
    case "WATCH":
      return "👀 WATCH";
    case "NOT_A_SPACE":
      return "NOT A SPACE";
  }
}

type IntegrateMode = NonNullable<Project["integrateMode"]> | "auto";
const INTEGRATE_MODES: Array<{ key: IntegrateMode; label: string; blurb: string }> = [
  { key: "auto", label: "Auto — from verdict", blurb: "Uses the Muse verdict: ADOPT→adopt, TAKE-IDEAS→bank rules, BUILD SKILL→draft skill, EXTEND→patch skill. No verdict yet → steal." },
  { key: "steal", label: "🥷 Steal patterns", blurb: "Extract reusable patterns, prompts & structure into a steal note — no install." },
  { key: "take-ideas", label: "💡 Take ideas — bank rules", blurb: "Bank 1–6 named, executable rules into AGENTS.md / standards + a steal note." },
  { key: "build-skill", label: "🛠️ Build skill", blurb: "Draft a real new custom skill (SKILL.md) from the seed — draft only, not published." },
  { key: "extend-skill", label: "🧩 Extend skill", blurb: "Patch one named existing skill, one section only." },
  { key: "adopt", label: "✅ Adopt", blurb: "License + safety check and an adoption brief — staged only, no spend/publish." },
  { key: "trial", label: "🧪 Trial", blurb: "Set up a small reversible trial scaffold with a named proof + budget." },
];
function integrateModeLabel(m: Project["integrateMode"]): string {
  switch (m) {
    case "steal": return "🥷 STEAL";
    case "take-ideas": return "💡 TAKE-IDEAS";
    case "build-skill": return "🛠️ BUILD SKILL";
    case "extend-skill": return "🧩 EXTEND SKILL";
    case "adopt": return "✅ ADOPT";
    case "trial": return "🧪 TRIAL";
    case "auto": return "AUTO";
    default: return "INTEGRATE";
  }
}
function suggestedIntegrateMode(verdict: Project["museVerdict"]): IntegrateMode {
  switch (verdict) {
    case "ADOPT": return "adopt";
    case "TAKE-IDEAS": return "take-ideas";
    case "BUILD SKILL": return "build-skill";
    case "EXTEND SKILL": return "extend-skill";
    case "TRIAL": return "trial";
    default: return "steal";
  }
}

/**
 * The Space Potential block on a card: badge (score + verdict) or the
 * not-evaluated / queued / failed state, the one-sentence Space idea, and
 * an expandable detail with the four subscores, the autonomous loop, the
 * leverage chips, the income path, and the first build step. While an
 * evaluation is queued it polls its dispatch status so a dead evaluation
 * task reconciles to FAILED instead of spinning forever.
 */
function SpacePotentialSection({ project }: { project: Project }) {
  const [open, setOpen] = useState(false);
  const space = project.spaceStatus;
  const verdict = project.spaceVerdict;
  const status = useQuery({
    queryKey: ["space-status", project.id],
    queryFn: () => api.getSpacePotentialStatus({ projectId: project.id }),
    enabled: space === "queued" || space === "failed",
    refetchInterval: space === "queued" ? 10_000 : false,
  });
  const subscores: Array<{ label: string; value: number | null; max: number }> = [
    { label: "Autonomous Action Fit", value: project.spaceAutonomy, max: 30 },
    { label: "Leverage Our Resources", value: project.spaceLeverage, max: 25 },
    { label: "Income Path", value: project.spaceIncome, max: 30 },
    { label: "Space Buildability", value: project.spaceBuildability, max: 15 },
  ];
  return (
    <div
      className="mt-4 border border-[var(--border)] bg-[var(--surface-alt)] p-3"
      style={{ borderRadius: "var(--radius)" }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <MonoLabel>✦ Space Potential</MonoLabel>
        {space === "done" && verdict && project.spaceScore !== null && (
          <span
            className={`border px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.1em] ${spaceVerdictClasses(verdict)}`}
            style={{ borderRadius: "3px" }}
            aria-label={`Space Potential score ${project.spaceScore} out of 100 — ${spaceVerdictLabel(verdict)}`}
          >
            {project.spaceScore} · {spaceVerdictLabel(verdict)}
          </span>
        )}
        {space === "queued" && (
          <span className="font-mono text-[11px] text-[var(--accent)]" role="status">
            Queued — scoring this repo as a Space…
          </span>
        )}
        {space === "none" && (
          <span className="font-mono text-[11px] text-[var(--faint)]">Not evaluated</span>
        )}
        {space === "failed" && (
          <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--red)]">FAILED</span>
        )}
        <span className="flex-1" />
        {space === "done" && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? `Hide Space Potential details for ${project.repo}` : `Show Space Potential details for ${project.repo}`}
            onClick={() => setOpen((v) => !v)}
            className="border border-[var(--border)] px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.06em] text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            style={{ borderRadius: "3px" }}
          >
            {open ? "▾ Hide details" : "▸ Details"}
          </button>
        )}
      </div>
      {space === "done" && project.spaceIdea && (
        <p className="mt-2 text-sm leading-relaxed font-bold text-[var(--text)]">{project.spaceIdea}</p>
      )}
      {space === "failed" && status.data?.error && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{status.data.error}</p>
      )}
      {space === "done" && open && (
        <div className="mt-3 space-y-3">
          <dl className="space-y-1.5">
            {subscores.map((s) => (
              <div key={s.label} className="flex items-center gap-2 font-mono text-[11px]">
                <dt className="w-44 shrink-0 text-[var(--faint)]">{s.label}</dt>
                <dd className="h-1.5 flex-1 bg-[var(--border)]" style={{ borderRadius: "2px" }} aria-hidden="true">
                  <div
                    className="h-full bg-[var(--accent)]"
                    style={{ width: `${s.value === null ? 0 : Math.min(100, (s.value / s.max) * 100)}%`, borderRadius: "2px" }}
                  />
                </dd>
                <dd className="w-12 shrink-0 text-right text-[var(--dim)]">
                  {s.value === null ? "—" : `${s.value}/${s.max}`}
                </dd>
              </div>
            ))}
          </dl>
          {project.autonomousLoop && (
            <p className="text-sm leading-relaxed">
              <MonoLabel>Autonomous loop&nbsp;&nbsp;</MonoLabel>
              <span className="text-[var(--text)]">{project.autonomousLoop}</span>
            </p>
          )}
          {project.spaceLeverageList.length > 0 && (
            <div>
              <MonoLabel>Leverages</MonoLabel>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {project.spaceLeverageList.map((asset) => (
                  <span
                    key={asset}
                    className="border border-[var(--accent-dim)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent)]"
                    style={{ borderRadius: "3px" }}
                  >
                    {asset}
                  </span>
                ))}
              </div>
            </div>
          )}
          {project.incomePath && (
            <p className="text-sm leading-relaxed">
              <MonoLabel>Income path&nbsp;&nbsp;</MonoLabel>
              <span className="text-[var(--text)]">{project.incomePath}</span>
            </p>
          )}
          {project.spaceFirstStep && (
            <p className="text-sm leading-relaxed">
              <MonoLabel>First build step&nbsp;&nbsp;</MonoLabel>
              <span className="text-[var(--text)]">{project.spaceFirstStep}</span>
            </p>
          )}
          {project.spaceEvaluatedAt && (
            <p className="font-mono text-[11px] text-[var(--faint)]">Evaluated {project.spaceEvaluatedAt.slice(0, 10)}</p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The SEND TO MUSE block on a card: Muse's stack verdict badge, the
 * mandatory overlap line (which existing skills / connectors / banked
 * rules this repo duplicates, extends, conflicts with, or is covered by),
 * the one-sentence value, the cost/risk line, and — for BUILD SKILL /
 * EXTEND SKILL — an expandable skill draft seed. While an evaluation is
 * queued it polls its dispatch status so a dead evaluation task
 * reconciles to FAILED instead of spinning forever.
 */
function MuseEvalSection({ project }: { project: Project }) {
  const [open, setOpen] = useState(false);
  const muse = project.museEvalStatus;
  const verdict = project.museVerdict;
  const seed = project.museSkillSeed;
  const status = useQuery({
    queryKey: ["muse-eval-status", project.id],
    queryFn: () => api.getMuseEvalStatus({ projectId: project.id }),
    enabled: muse === "queued" || muse === "failed",
    refetchInterval: muse === "queued" ? 10_000 : false,
  });
  return (
    <div
      className="mt-4 border border-[var(--border)] bg-[var(--surface-alt)] p-3"
      style={{ borderRadius: "var(--radius)" }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <MonoLabel>⤴ Send to Muse — Stack Eval</MonoLabel>
        {muse === "done" && verdict && (
          <span
            className={`border px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.1em] ${museVerdictClasses(verdict)}`}
            style={{ borderRadius: "3px" }}
            aria-label={`Muse stack verdict ${verdict}`}
          >
            {verdict}
          </span>
        )}
        {muse === "queued" && (
          <span className="font-mono text-[11px] text-[var(--accent)]" role="status">
            Queued — Muse is evaluating this against the stack…
          </span>
        )}
        {muse === "none" && (
          <span className="font-mono text-[11px] text-[var(--faint)]">Not evaluated</span>
        )}
        {muse === "failed" && (
          <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--red)]">FAILED</span>
        )}
        <span className="flex-1" />
        {muse === "done" && seed && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? `Hide the skill draft seed for ${project.repo}` : `Show the skill draft seed for ${project.repo}`}
            onClick={() => setOpen((v) => !v)}
            className="border border-[var(--border)] px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.06em] text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            style={{ borderRadius: "3px" }}
          >
            {open ? "▾ Hide skill seed" : "▸ Skill seed"}
          </button>
        )}
      </div>
      {muse === "done" && project.museSummary && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{project.museSummary}</p>
      )}
      {muse === "done" && project.museOverlap.length > 0 && (
        <p className="mt-2 text-sm leading-relaxed">
          <MonoLabel>Overlaps&nbsp;&nbsp;</MonoLabel>
          <span className="text-[var(--text)]">
            {project.museOverlap.map((o) => `${o.name} — ${overlapRelationLabel(o.relation)}`).join(" · ")}
          </span>
        </p>
      )}
      {muse === "done" && project.museOverlap.length === 0 && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          <MonoLabel>Overlaps&nbsp;&nbsp;</MonoLabel>
          None found — the stack was checked (custom skills, connectors, banked rules) and nothing overlaps.
        </p>
      )}
      {muse === "done" && project.museValue && (
        <p className="mt-2 text-sm leading-relaxed">
          <MonoLabel>Value if taken&nbsp;&nbsp;</MonoLabel>
          <span className="text-[var(--text)]">{project.museValue}</span>
        </p>
      )}
      {muse === "done" && project.museRisk && (
        <p className="mt-2 text-sm leading-relaxed">
          <MonoLabel>Cost / risk&nbsp;&nbsp;</MonoLabel>
          <span className="text-[var(--dim)]">{project.museRisk}</span>
        </p>
      )}
      {muse === "failed" && (status.data?.error || project.museSummary) && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{status.data?.error || project.museSummary}</p>
      )}
      {muse === "done" && seed && open && (
        <div className="mt-3 space-y-2.5 border-t border-[var(--border)] pt-3">
          <p className="text-sm leading-relaxed">
            <MonoLabel>Skill seed&nbsp;&nbsp;</MonoLabel>
            <span className="font-mono font-bold text-[var(--accent)]">{seed.name}</span>
            <span className="text-[var(--dim)]"> — draft only; nothing is installed from this lane.</span>
          </p>
          {seed.rules.length > 0 && (
            <div>
              <MonoLabel>Rules it would carry</MonoLabel>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-[var(--text)]">
                {seed.rules.map((rule, i) => (
                  <li key={i}>{rule}</li>
                ))}
              </ol>
            </div>
          )}
          {seed.evidence && (
            <p className="text-sm leading-relaxed">
              <MonoLabel>Source evidence&nbsp;&nbsp;</MonoLabel>
              <span className="text-[var(--dim)]">{seed.evidence}</span>
            </p>
          )}
          {seed.boundary && (
            <p className="text-sm leading-relaxed">
              <MonoLabel>Boundary — must not duplicate&nbsp;&nbsp;</MonoLabel>
              <span className="text-[var(--text)]">{seed.boundary}</span>
            </p>
          )}
        </div>
      )}
      {muse === "done" && project.museEvaluatedAt && (
        <p className="mt-2 font-mono text-[11px] text-[var(--faint)]">Evaluated {project.museEvaluatedAt.slice(0, 10)}</p>
      )}
    </div>
  );
}

/**
 * The INTEGRATE INTO STACK block on a card: SEND TO MUSE only judges —
 * this block DOES the integration. A mode picker (Auto from verdict,
 * Steal, Take-Ideas, Build Skill, Extend Skill, Adopt, Trial) plus the
 * result: what was actually integrated and the artifacts created (steal
 * notes, banked rules, drafted skills). While an integration is in flight
 * it polls its dispatch status so a dead task reconciles to FAILED.
 * Shared by project cards and X idea cards via plain props.
 */
function IntegrateSection({
  status,
  mode,
  summary,
  artifacts,
  completedAt,
  verdict,
  subjectLabel,
  onIntegrate,
  integratePending,
  statusQueryKey,
  fetchStatus,
}: {
  status: Project["integrateStatus"];
  mode: Project["integrateMode"];
  summary: string;
  artifacts: string[];
  completedAt: string | null;
  verdict: Project["museVerdict"];
  subjectLabel: string;
  onIntegrate: (mode: IntegrateMode) => void;
  integratePending: boolean;
  statusQueryKey: string;
  fetchStatus: () => Promise<unknown>;
}) {
  const suggested = suggestedIntegrateMode(verdict);
  const [picked, setPicked] = useState<IntegrateMode>("auto");
  const [pickerOpen, setPickerOpen] = useState(false);
  const inFlight = status === "queued" || status === "running";
  const poll = useQuery({
    queryKey: [statusQueryKey],
    queryFn: fetchStatus,
    enabled: inFlight || status === "failed",
    refetchInterval: inFlight ? 10_000 : false,
  });
  void poll;
  const pickedInfo = INTEGRATE_MODES.find((m) => m.key === picked) ?? INTEGRATE_MODES[0]!;
  const effectiveLabel = picked === "auto" ? `Auto → ${integrateModeLabel(suggested)}` : pickedInfo.label;
  return (
    <div
      className="mt-4 border border-[var(--green)]/40 bg-[var(--surface-alt)] p-3"
      style={{ borderRadius: "var(--radius)", borderColor: "color-mix(in srgb, var(--green) 45%, var(--border))" }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <MonoLabel>🧩 Integrate into Stack — take · steal · build</MonoLabel>
        {status === "done" && mode && (
          <span className="border border-[var(--green)] px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--green)]" style={{ borderRadius: "3px" }} aria-label={`Integrated via ${integrateModeLabel(mode)}`}>
            ✅ {integrateModeLabel(mode)} · INTEGRATED
          </span>
        )}
        {inFlight && (
          <span className="font-mono text-[11px] text-[var(--accent)]" role="status">
            {status === "queued" ? "Queued — Muse is integrating this into the stack…" : "Integrating — stealing / banking / drafting for real…"}
          </span>
        )}
        {status === "none" && (
          <span className="font-mono text-[11px] text-[var(--faint)]">Not integrated yet — evaluation judges, this button does it</span>
        )}
        {status === "failed" && (
          <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--red)]">FAILED</span>
        )}
        <span className="flex-1" />
        {(status === "none" || status === "done" || status === "failed") && (
          <button
            type="button"
            aria-expanded={pickerOpen}
            aria-label={pickerOpen ? `Hide integrate options for ${subjectLabel}` : `Show integrate options for ${subjectLabel}`}
            onClick={() => setPickerOpen((v) => !v)}
            className="border border-[var(--border)] px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.06em] text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            style={{ borderRadius: "3px" }}
          >
            {pickerOpen ? "▾ Options" : "▸ How to integrate"}
          </button>
        )}
      </div>

      {status === "done" && summary && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{summary}</p>
      )}
      {status === "done" && artifacts.length > 0 && (
        <div className="mt-2">
          <MonoLabel>What landed in the stack</MonoLabel>
          <ul className="mt-1.5 space-y-1">
            {artifacts.map((a, i) => (
              <li key={i} className="flex gap-2 font-mono text-[11px] leading-relaxed text-[var(--dim)]">
                <span className="text-[var(--green)]" aria-hidden="true">✓</span>
                <span className="break-all">{a}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {status === "failed" && summary && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{summary}</p>
      )}
      {status === "done" && completedAt && (
        <p className="mt-2 font-mono text-[11px] text-[var(--faint)]">Integrated {completedAt.slice(0, 10)}{mode ? ` · ${integrateModeLabel(mode)}` : ""}</p>
      )}

      {(status === "none" || status === "failed" || pickerOpen) && !inFlight && (
        <div className="mt-3 border-t border-[var(--border)] pt-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Choose how to integrate ${subjectLabel} into the stack`}>
            {INTEGRATE_MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                aria-pressed={picked === m.key}
                onClick={() => setPicked(m.key)}
                className={`border px-2 py-1 font-mono text-[11px] font-bold tracking-[0.04em] ${picked === m.key ? "border-[var(--accent)] bg-[var(--accent)] text-black" : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"}`}
                style={{ borderRadius: "3px" }}
              >
                {m.key === "auto" ? `Auto → ${integrateModeLabel(suggested)}` : m.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">{pickedInfo.blurb} Your tap is your approval for this one integration — drafts &amp; banked rules only; nothing publishes or spends.</p>
          <button
            type="button"
            disabled={integratePending}
            onClick={() => onIntegrate(picked)}
            aria-label={`Integrate ${subjectLabel} into the stack using ${effectiveLabel}`}
            className="mt-2 border border-[var(--green)] bg-[var(--green)] px-4 py-2 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{ borderRadius: "var(--radius)" }}
          >
            {status === "done" ? `🧩 RE-INTEGRATE — ${effectiveLabel}` : status === "failed" ? `🧩 RETRY INTEGRATE — ${effectiveLabel}` : `🧩 INTEGRATE INTO STACK — ${effectiveLabel}`}
          </button>
        </div>
      )}
      {status === "done" && !pickerOpen && (
        <p className="mt-2 font-mono text-[11px] text-[var(--faint)]">Tap “How to integrate” above to re-integrate a different way (e.g. steal first, then build the skill).</p>
      )}
    </div>
  );
}

const BUILD_STEPS = ["Queued", "Designing", "Building", "AI verification", "Done"] as const;

function buildStepState(status: Project["spaceBuildStatus"], idx: number): "done" | "active" | "todo" {
  if (status === "done") return "done";
  if (status === "queued") return idx === 0 ? "active" : "todo";
  if (status === "building") return idx === 0 ? "done" : idx < 4 ? "active" : "todo";
  return "todo";
}

/**
 * The TURN INTO SPACE block on a card: the build pipeline strip while a
 * build is queued/building, the built Space's name + link when done (with
 * a Rebuild option), and the failure reason when failed. While a build is
 * in flight it polls its dispatch status so a dead build task reconciles
 * to FAILED instead of spinning forever.
 */
function SpaceBuildSection({
  project,
  onQueueBuild,
  buildPending,
}: {
  project: Project;
  onQueueBuild: (id: number) => void;
  buildPending: boolean;
}) {
  const build = project.spaceBuildStatus;
  const inFlight = build === "queued" || build === "building";
  const status = useQuery({
    queryKey: ["space-build-status", project.id],
    queryFn: () => api.getSpaceBuildStatus({ projectId: project.id }),
    enabled: inFlight,
    refetchInterval: inFlight ? 15_000 : false,
  });
  void status;
  if (build === "none") return null;
  return (
    <div
      className="mt-4 border border-[var(--accent-dim)] bg-[var(--surface-alt)] p-3"
      style={{ borderRadius: "var(--radius)" }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <MonoLabel>🏗️ Turn into Space</MonoLabel>
        {build === "done" && (
          <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--green)]">✅ SPACE BUILT</span>
        )}
        {build === "failed" && (
          <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--red)]">⚠️ BUILD FAILED</span>
        )}
        {(build === "queued" || build === "building") && (
          <span className="font-mono text-[11px] text-[var(--accent)]" role="status">
            {build === "queued" ? "Queued — the builder is picking it up…" : "Building your Space…"}
          </span>
        )}
      </div>

      {(build === "queued" || build === "building" || build === "done") && (
        <ol className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1.5" aria-label="Space build pipeline">
          {BUILD_STEPS.map((step, idx) => {
            const state = buildStepState(build, idx);
            return (
              <li key={step} className="flex items-center gap-1.5">
                <span
                  className={`border px-1.5 py-0.5 font-mono text-[11px] ${
                    state === "done"
                      ? "border-[var(--green)] text-[var(--green)]"
                      : state === "active"
                        ? "border-[var(--accent)] font-bold text-[var(--accent)]"
                        : "border-[var(--border)] text-[var(--faint)]"
                  }`}
                  style={{ borderRadius: "3px" }}
                  aria-current={state === "active" ? "step" : undefined}
                >
                  {state === "done" ? "✓ " : ""}{step}
                </span>
                {idx < BUILD_STEPS.length - 1 && (
                  <span className="font-mono text-[11px] text-[var(--faint)]" aria-hidden="true">→</span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {build === "done" && (
        <div className="mt-3">
          {project.spaceBuildName && (
            <p className="text-sm font-bold text-[var(--text)]">{project.spaceBuildName}</p>
          )}
          {project.spaceBuildNotes && (
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{project.spaceBuildNotes}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {project.spaceBuildUrl && (
              <a
                href={project.spaceBuildUrl}
                target="_blank"
                rel="noreferrer"
                className="border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85"
                style={{ borderRadius: "var(--radius)" }}
                aria-label={`Open the built Space ${project.spaceBuildName || project.spaceBuildSlug}`}
              >
                OPEN THE SPACE →
              </a>
            )}
            <button
              type="button"
              disabled={buildPending}
              onClick={() => onQueueBuild(project.id)}
              aria-label={`Rebuild the Space for ${project.repo}`}
              className="font-mono text-xs text-[var(--dim)] underline-offset-4 transition-colors hover:text-[var(--accent)] disabled:opacity-50"
            >
              ↻ Rebuild
            </button>
          </div>
          {project.spaceBuildCompletedAt && (
            <p className="mt-2 font-mono text-[11px] text-[var(--faint)]">Built {project.spaceBuildCompletedAt.slice(0, 10)}</p>
          )}
        </div>
      )}

      {build === "failed" && (
        <div className="mt-2">
          {project.spaceBuildNotes && (
            <p className="text-sm leading-relaxed text-[var(--dim)]">{project.spaceBuildNotes}</p>
          )}
          <p className="mt-1 font-mono text-[11px] text-[var(--faint)]">Tap ⚠️ BUILD FAILED — Retry below to run the build again.</p>
        </div>
      )}
    </div>
  );
}

function ProjectCard({
  project,
  onFlag,
  onQueueUseful,
  onAnalyse,
  onQueueSpace,
  onQueueBuild,
  onQueueMuse,
  onQueueIntegrate,
  flagPending,
  usefulPending,
  analysisPending,
  spacePending,
  buildPending,
  musePending,
  integratePending,
}: {
  project: Project;
  onFlag: (id: number, flag: Project["flag"]) => void;
  onQueueUseful: (id: number) => void;
  onAnalyse: (id: number) => void;
  onQueueSpace: (id: number) => void;
  onQueueBuild: (id: number) => void;
  onQueueMuse: (id: number) => void;
  onQueueIntegrate: (id: number, mode: IntegrateMode) => void;
  flagPending: boolean;
  usefulPending: boolean;
  analysisPending: boolean;
  spacePending: boolean;
  buildPending: boolean;
  musePending: boolean;
  integratePending: boolean;
}) {
  const shortlisted = project.flag === "shortlist";
  const dismissed = project.flag === "dismissed";
  const useful = project.usefulStatus;
  const analysis = project.analysisStatus;
  const verdict = project.analysisVerdict;
  const facts = parseFacts(project.analysisFacts);
  const swarmDeemphasised =
    analysis === "done" && (verdict === "HOLD" || verdict === "SKIP" || verdict === "NOT_FOUND");
  const space = project.spaceStatus;
  const build = project.spaceBuildStatus;
  const muse = project.museEvalStatus;
  const buildCandidate =
    project.spaceVerdict === "SPACE_CANDIDATE" || project.spaceVerdict === "SPACE_IDEA";
  // Hint only — never a score: the analysis facts suggest autonomy +
  // leverage (Docker present, automation/agent/bot category, API/MCP
  // topics). Shown only until a real Space Potential evaluation runs.
  const spaceHintSignals: string[] = [];
  if (facts && (facts.hasDockerfile === true || facts.hasDockerCompose === true)) spaceHintSignals.push("Docker present");
  if (project.category === "AI agents" || project.category === "Automation scripts" || project.category === "Practical bots") spaceHintSignals.push(`${project.category} category`);
  if (facts && Array.isArray(facts.topics) && facts.topics.some((t) => /api|mcp/i.test(t))) spaceHintSignals.push("API/MCP topics");
  const likelySpaceCandidate =
    analysis === "done" && verdict !== null && verdict !== "NOT_FOUND" && space === "none" && spaceHintSignals.length >= 2;
  const factRows: Array<[string, string]> = [];
  if (facts && verdict !== "NOT_FOUND") {
    const push = (label: string, value: string | null) => { if (value !== null) factRows.push([label, value]); };
    push("Stars", fmtNum(facts.stars));
    push("Forks", fmtNum(facts.forks));
    push("Language", fmtStr(facts.language));
    push("License", fmtStr(facts.license));
    push("Archived", fmtBool(facts.archived));
    push("Created", fmtStr(facts.createdAt));
    push("Last pushed", fmtStr(facts.lastPushedAt));
    push("Open issues", fmtNum(facts.openIssues));
    push("Size", facts.sizeKb === undefined ? null : facts.sizeKb === "unavailable" ? "unavailable" : `${facts.sizeKb.toLocaleString()} KB`);
    push("Description", fmtBool(facts.hasDescription));
    push("README", fmtBool(facts.hasReadme));
    push("Dockerfile", fmtBool(facts.hasDockerfile));
    push("Compose", fmtBool(facts.hasDockerCompose));
    push("Topics", facts.topics === undefined ? null : facts.topics === "unavailable" ? "unavailable" : facts.topics.length > 0 ? facts.topics.join(", ") : "none");
  }

  return (
    <article
      className={`border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 ${
        dismissed ? "opacity-55" : ""
      }`}
      style={{ borderRadius: "var(--radius)" }}
    >
      {/* Repo line */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <a
          href={project.url}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-base font-bold break-all text-[var(--accent)] underline-offset-4 hover:underline"
          aria-label={`Open ${project.repo} on GitHub`}
        >
          {project.repo}
        </a>
        {shortlisted && (
          <span className="text-[var(--accent)]" aria-label="Shortlisted">
            ★
          </span>
        )}
        {project.isUpdate && (
          <span
            className="border border-[var(--accent-dim)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent)]"
            style={{ borderRadius: "3px" }}
            title="Previously reported repo, back with a meaningful update"
          >
            ↻ UPDATE
          </span>
        )}
        {dismissed && (
          <span className="font-mono text-[11px] tracking-[0.14em] text-[var(--faint)] uppercase">
            Dismissed
          </span>
        )}
      </div>

      {/* Meta line */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-xs text-[var(--dim)]">
        <span
          className="border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 py-0.5 text-[var(--text)]"
          style={{ borderRadius: "3px" }}
        >
          {project.category}
        </span>
        <span>updated {project.updatedDate}</span>
        <span>{project.license === "none" ? "no license" : project.license}</span>
        <span aria-label={`${project.stars} stars`}>★ {project.stars.toLocaleString()}</span>
        <span>reported {project.reportedDate}</span>
        {project.source === "manual query" && (
          <span className="border border-[var(--border)] px-1.5 py-0.5 text-[var(--accent)]" style={{ borderRadius: "3px" }}>manual query</span>
        )}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[var(--text)]">
        {project.description}
      </p>

      {/* Deploy */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={`border px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.1em] uppercase ${difficultyClasses(project.deployDifficulty)}`}
          style={{ borderRadius: "3px" }}
        >
          Deploy: {project.deployDifficulty}
        </span>
        <span className="text-xs text-[var(--dim)]">{project.deployNote}</span>
      </div>

      <div className="mt-3 space-y-1.5 text-sm leading-relaxed">
        <p>
          <MonoLabel>Why&nbsp;&nbsp;</MonoLabel>
          <span className="text-[var(--text)]">{project.why}</span>
        </p>
        <p>
          <MonoLabel>Watch-outs&nbsp;&nbsp;</MonoLabel>
          <span className="text-[var(--dim)]">{project.watchOuts}</span>
        </p>
      </div>

      {/* Git analysis — triage gate before the swarm */}
      <div
        className="mt-4 border border-[var(--border)] bg-[var(--surface-alt)] p-3"
        style={{ borderRadius: "var(--radius)" }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <MonoLabel>Git analysis</MonoLabel>
          {analysis === "done" && verdict && (
            <span
              className={`border px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.1em] ${verdictClasses(verdict)}`}
              style={{ borderRadius: "3px" }}
              aria-label={`Analysis verdict ${verdictLabel(verdict)}`}
            >
              {verdictLabel(verdict)}
            </span>
          )}
          {(analysis === "queued" || analysis === "running") && (
            <span className="font-mono text-[11px] text-[var(--accent)]" role="status">
              {analysis === "queued" ? "Queued — measuring this repo…" : "Running — measuring this repo on GitHub…"}
            </span>
          )}
          {analysis === "none" && (
            <span className="font-mono text-[11px] text-[var(--faint)]">Not analysed yet</span>
          )}
          {analysis === "failed" && (
            <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--red)]">FAILED</span>
          )}
          <span className="flex-1" />
          {(analysis === "none" || analysis === "failed" || analysis === "done") && (
            <button
              type="button"
              disabled={analysisPending}
              onClick={() => onAnalyse(project.id)}
              aria-label={analysis === "done" ? `Re-analyse ${project.repo}` : `Analyse ${project.repo}`}
              className="border border-[var(--border)] px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.06em] text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
              style={{ borderRadius: "3px" }}
            >
              {analysis === "done" ? "↻ Re-analyse" : analysis === "failed" ? "↻ Analyse again" : "🔍 Analyse"}
            </button>
          )}
        </div>
        {analysis === "done" && project.analysisSummary && (
          <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{project.analysisSummary}</p>
        )}
        {analysis === "failed" && project.analysisSummary && (
          <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{project.analysisSummary}</p>
        )}
        {analysis === "done" && factRows.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
            {factRows.map(([label, value]) => (
              <div key={label} className="flex gap-1.5 font-mono text-[11px]">
                <dt className="text-[var(--faint)]">{label}:</dt>
                <dd className="break-all text-[var(--dim)]">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {analysis === "done" && project.analysedAt && (
          <p className="mt-2 font-mono text-[11px] text-[var(--faint)]">Analysed {project.analysedAt.slice(0, 10)}</p>
        )}
        {swarmDeemphasised && (
          <p className="mt-2 font-mono text-[11px] leading-relaxed text-[var(--dim)]">
            {verdict === "NOT_FOUND"
              ? "Not sent by default — this repo doesn't exist (404), so there's nothing for the swarm to review. The button below still works if you want to override."
              : verdict === "SKIP"
                ? "Analysis says SKIP — archived, empty, or clearly off-stack. Sending it to the swarm is usually not worth it; the button below still works if you disagree."
                : "Analysis says HOLD — real repo, but weak or stale. It's parked for your eyeball first; the button below still works if you want the swarm's take anyway."}
          </p>
        )}
        {likelySpaceCandidate && (
          <p className="mt-2 font-mono text-[11px] leading-relaxed text-[var(--accent)]">
            ✦ Likely Space candidate — {spaceHintSignals.join(" · ")}. Run ✦ SPACE POTENTIAL below to score it.
          </p>
        )}
      </div>

      {/* Space Potential — could this repo become a self-running Space? */}
      <SpacePotentialSection project={project} />

      {/* SEND TO MUSE — does this add value to our stack? */}
      <MuseEvalSection project={project} />

      {/* INTEGRATE INTO STACK — actually take / steal / build it in */}
      <IntegrateSection
        status={project.integrateStatus}
        mode={project.integrateMode}
        summary={project.integrateSummary}
        artifacts={project.integrateArtifacts}
        completedAt={project.integrateCompletedAt}
        verdict={project.museVerdict}
        subjectLabel={project.repo}
        onIntegrate={(mode) => onQueueIntegrate(project.id, mode)}
        integratePending={integratePending}
        statusQueryKey={`integrate-status-${project.id}`}
        fetchStatus={() => api.getIntegrateStatus({ projectId: project.id })}
      />

      {/* TURN INTO SPACE — build state, pipeline, built-Space link */}
      <SpaceBuildSection project={project} onQueueBuild={onQueueBuild} buildPending={buildPending} />

      {/* Usefulness brief */}
      {useful === "DONE" && project.usefulSummary && (
        <div
          className="mt-4 border border-[var(--accent-dim)] bg-[var(--surface-alt)] p-3"
          style={{ borderRadius: "var(--radius)" }}
        >
          <MonoLabel>
            {project.usefulBoardRef
              ? "Usefulness brief — Board swarm · QA'd by Muse"
              : "Usefulness brief — Agent37 review · QA'd by Muse"}
          </MonoLabel>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">
            {project.usefulSummary}
          </p>
          {project.usefulBriefUrl && (
            <a
              href={project.usefulBriefUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block font-mono text-xs font-bold tracking-[0.08em] text-[var(--accent)] underline-offset-4 hover:underline"
              aria-label={`Open the full usefulness brief for ${project.repo}`}
            >
              OPEN THE FULL BRIEF →
            </a>
          )}
          {project.usefulBoardRef && (
            <p className="mt-2 font-mono text-[11px] leading-relaxed break-all text-[var(--faint)]">
              Swarm tasks (Vercel Board · general): {project.usefulBoardRef}
            </p>
          )}
        </div>
      )}
      {useful === "FAILED" && project.usefulSummary && (
        <div
          className="mt-4 border border-[var(--border)] bg-[var(--surface-alt)] p-3"
          style={{ borderRadius: "var(--radius)" }}
        >
          <MonoLabel>Usefulness check failed</MonoLabel>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
            {project.usefulSummary}
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={flagPending}
          onClick={() => onFlag(project.id, shortlisted ? "none" : "shortlist")}
          aria-label={
            shortlisted
              ? `Remove ${project.repo} from the shortlist`
              : `Shortlist ${project.repo}`
          }
          className="border border-[var(--border)] px-3 py-1.5 font-mono text-xs text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
          style={{ borderRadius: "var(--radius)" }}
        >
          {shortlisted ? "★ Shortlisted" : "☆ Shortlist"}
        </button>
        {dismissed ? (
          <button
            type="button"
            disabled={flagPending}
            onClick={() => onFlag(project.id, "none")}
            aria-label={`Restore ${project.repo}`}
            className="border border-[var(--border)] px-3 py-1.5 font-mono text-xs text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
            style={{ borderRadius: "var(--radius)" }}
          >
            Restore
          </button>
        ) : (
          <button
            type="button"
            disabled={flagPending}
            onClick={() => onFlag(project.id, "dismissed")}
            aria-label={`Dismiss ${project.repo}`}
            className="border border-[var(--border)] px-3 py-1.5 font-mono text-xs text-[var(--dim)] transition-colors hover:border-[var(--red)] hover:text-[var(--red)] disabled:opacity-50"
            style={{ borderRadius: "var(--radius)" }}
          >
            Dismiss
          </button>
        )}

        <span className="flex-1" />

        {project.integrateStatus === "queued" || project.integrateStatus === "running" ? (
          <button
            type="button"
            disabled
            aria-label={`Integration for ${project.repo} is in progress`}
            className="cursor-wait border px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] opacity-80"
            style={{ borderRadius: "var(--radius)", borderColor: "var(--green)", color: "var(--green)" }}
          >
            🧩 INTEGRATING…
          </button>
        ) : project.integrateStatus === "done" ? (
          <button
            type="button"
            disabled
            aria-label={`${project.repo} is integrated into the stack`}
            className="border px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] opacity-90"
            style={{ borderRadius: "var(--radius)", borderColor: "var(--green)", color: "var(--green)" }}
          >
            ✅ INTEGRATED
          </button>
        ) : (
          <button
            type="button"
            disabled={integratePending}
            onClick={() => onQueueIntegrate(project.id, "auto")}
            aria-label={`Integrate ${project.repo} into the stack — take, steal, build skill or adopt based on its Muse verdict`}
            className="border px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{ borderRadius: "var(--radius)", borderColor: "var(--green)", background: "var(--green)" }}
          >
            🧩 INTEGRATE INTO STACK
          </button>
        )}

        {muse === "queued" ? (
          <button
            type="button"
            disabled
            aria-label={`Muse stack evaluation for ${project.repo} is queued`}
            className="cursor-wait border border-[var(--accent-dim)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] opacity-80"
            style={{ borderRadius: "var(--radius)" }}
          >
            ⤴ EVALUATING…
          </button>
        ) : (
          <button
            type="button"
            disabled={musePending}
            onClick={() => onQueueMuse(project.id)}
            aria-label={`Send ${project.repo} to Muse for a stack evaluation`}
            className={
              muse === "done" || muse === "failed"
                ? "border border-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-50"
                : "border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
            }
            style={{ borderRadius: "var(--radius)" }}
          >
            {muse === "done" ? "⤴ RE-EVALUATE" : muse === "failed" ? "⤴ EVALUATE AGAIN" : "⤴ SEND TO MUSE"}
          </button>
        )}

        {space === "queued" ? (
          <button
            type="button"
            disabled
            aria-label={`Space Potential evaluation for ${project.repo} is queued`}
            className="cursor-wait border border-[var(--accent-dim)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] opacity-80"
            style={{ borderRadius: "var(--radius)" }}
          >
            ✦ EVALUATING…
          </button>
        ) : (
          <button
            type="button"
            disabled={spacePending}
            onClick={() => onQueueSpace(project.id)}
            aria-label={`Evaluate ${project.repo} for Space Potential`}
            className="border border-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-50"
            style={{ borderRadius: "var(--radius)" }}
          >
            {space === "done" ? "✦ RE-EVALUATE" : space === "failed" ? "✦ EVALUATE AGAIN" : "✦ SPACE POTENTIAL"}
          </button>
        )}

        {build === "queued" || build === "building" ? (
          <button
            type="button"
            disabled
            aria-label={`A Space build for ${project.repo} is in progress`}
            className="cursor-wait border border-[var(--accent-dim)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] opacity-80"
            style={{ borderRadius: "var(--radius)" }}
          >
            🏗️ QUEUED — Building your Space…
          </button>
        ) : build === "done" ? (
          <button
            type="button"
            disabled
            aria-label={`The Space for ${project.repo} is built`}
            className="border border-[var(--green)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--green)] opacity-90"
            style={{ borderRadius: "var(--radius)" }}
          >
            ✅ SPACE BUILT
          </button>
        ) : (
          <button
            type="button"
            disabled={buildPending}
            onClick={() => onQueueBuild(project.id)}
            aria-label={
              build === "failed"
                ? `Retry building a Space from ${project.repo}`
                : `Turn ${project.repo} into a Space — one tap approves the build`
            }
            className={
              build === "failed"
                ? "border border-[var(--red)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--red)] transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-50"
                : buildCandidate
                  ? "border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
                  : "border border-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-50"
            }
            style={{ borderRadius: "var(--radius)" }}
          >
            {build === "failed" ? "⚠️ BUILD FAILED — Retry" : "🏗️ TURN INTO SPACE"}
          </button>
        )}

        {useful === "QUEUED" ? (
          <QueuedSwarmButton
            project={project}
            onQueueUseful={onQueueUseful}
            usefulPending={usefulPending}
          />
        ) : (
          <button
            type="button"
            disabled={usefulPending}
            onClick={() => onQueueUseful(project.id)}
            aria-label={`Send ${project.repo} to the swarm for a usefulness check`}
            className={
              swarmDeemphasised
                ? "border border-[var(--border)] px-3 py-1.5 font-mono text-xs tracking-[0.06em] text-[var(--dim)] opacity-70 transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
                : "border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
            }
            style={{ borderRadius: "var(--radius)" }}
          >
            {useful === "DONE" || useful === "FAILED"
              ? "↻ RE-CHECK"
              : "⚡ SEND TO THE SWARM"}
          </button>
        )}
      </div>
    </article>
  );
}

/**
 * The action button for a project marked QUEUED. A row queued before the
 * swarm flow existed has no dispatch record (`getUsefulStatus` says
 * "none") — it was never sent anywhere, so offer the dispatch instead of
 * a dead "queued" label. A live swarm run (QUEUED/RUNNING dispatch) shows
 * the waiting state.
 */
function QueuedSwarmButton({
  project,
  onQueueUseful,
  usefulPending,
}: {
  project: Project;
  onQueueUseful: (id: number) => void;
  usefulPending: boolean;
}) {
  const status = useQuery({
    queryKey: ["useful-status", project.id],
    queryFn: () => api.getUsefulStatus({ id: project.id }),
    refetchInterval: 10_000,
  });
  if (status.data?.status === "none") {
    return (
      <button
        type="button"
        disabled={usefulPending}
        onClick={() => onQueueUseful(project.id)}
        aria-label={`Send ${project.repo} to the swarm for a usefulness check`}
        className="border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
        style={{ borderRadius: "var(--radius)" }}
      >
        ⚡ SEND TO THE SWARM
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled
      aria-label={`${project.repo} usefulness check is with the swarm`}
      className="cursor-wait border border-[var(--accent-dim)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] opacity-80"
      style={{ borderRadius: "var(--radius)" }}
    >
      QUEUED — the swarm is on it
    </button>
  );
}

/**
 * The auto-analyse pipeline strip (Dave's order 2026-12-02): every new
 * find runs git analysis → (SEND/HOLD) → Muse stack eval on its own, and
 * the board defaults to Winners only. This strip shows the funnel live —
 * what's waiting, what's running, how many winners, how many were
 * filtered out — and the manual sweep button that drains the backlog in
 * batches (it also fires on its own whenever the pipeline sits idle with
 * backlog waiting). INTEGRATE stays a per-card tap; nothing here does it.
 */
function AutoAnalysePanel({
  auto,
  running,
  error,
  onRun,
}: {
  auto: Stats["auto"] | undefined;
  running: boolean;
  error: string | null;
  onRun: () => void;
}) {
  const backlog = auto ? auto.awaitingAnalysis + auto.awaitingStackEval + auto.xAwaitingEval : 0;
  const inFlight = auto ? auto.analysing + auto.evaluating + auto.xEvaluating : 0;
  const winners = auto ? auto.winners + auto.xWinners : 0;
  const filteredOut = auto ? auto.filteredOut + auto.xFilteredOut : 0;
  return (
    <section
      aria-label="Auto-analyse pipeline"
      className="mt-5 border border-[var(--green)]/40 bg-[var(--surface)] p-4"
      style={{ borderRadius: "var(--radius)", borderColor: "color-mix(in srgb, var(--green) 45%, var(--border))" }}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <MonoLabel>⚡ Auto-analyse — winners only</MonoLabel>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
            Every new find analyses itself — git analysis first, then the Muse stack eval for anything
            that passes — and this board shows only the <span className="text-[var(--text)]">winners that help our stack</span>{" "}
            (ADOPT · TAKE-IDEAS · BUILD SKILL · EXTEND SKILL) plus whatever is still being analysed.
            The rest sits behind “Show everything”. 🧩 Integrate still takes your tap on the card.
          </p>
        </div>
        <button
          type="button"
          disabled={running || backlog === 0}
          onClick={onRun}
          aria-label="Run the auto-analyse sweep now — queue analysis and stack evaluations for the backlog"
          className="border border-[var(--green)] bg-[var(--green)] px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
          style={{ borderRadius: "var(--radius)" }}
        >
          {running ? "Queuing…" : backlog > 0 ? `⚡ Analyse backlog (${backlog})` : "✓ Backlog clear"}
        </button>
      </div>
      {auto && (
        <dl
          className="mt-3 grid grid-cols-2 gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-5"
          style={{ borderRadius: "var(--radius)" }}
          aria-label="Auto-analyse funnel counts"
        >
          <div className="bg-[var(--surface-alt)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">Waiting to analyse</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--text)]">{auto.awaitingAnalysis + auto.xAwaitingEval}</dd>
          </div>
          <div className="bg-[var(--surface-alt)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">Analysing now</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--text)]">{inFlight}</dd>
          </div>
          <div className="bg-[var(--surface-alt)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">Waiting for stack eval</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--text)]">{auto.awaitingStackEval}</dd>
          </div>
          <div className="bg-[var(--surface-alt)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">🏆 Winners</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--green)]">{winners}</dd>
          </div>
          <div className="bg-[var(--surface-alt)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">Filtered out</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--text)]">{filteredOut}</dd>
          </div>
        </dl>
      )}
      {inFlight > 0 && (
        <p className="mt-2 font-mono text-xs text-[var(--accent)]" role="status">
          Pipeline running — {inFlight} {inFlight === 1 ? "job" : "jobs"} in flight. Winners land on this board by themselves as verdicts come in.
        </p>
      )}
      {error && (
        <p className="mt-2 font-mono text-xs text-[var(--red)]" role="alert">
          Couldn't run the sweep — {error}
        </p>
      )}
    </section>
  );
}

function StatsStrip({ stats }: { stats: Stats }) {
  const cells: Array<{ label: string; value: string }> = [
    { label: "Projects", value: String(stats.totalProjects) },
    { label: "Last scan", value: stats.lastReportedDate ?? "—" },
    { label: "Shortlisted", value: String(stats.shortlisted) },
    ...CATEGORIES.map((c) => ({
      label: c,
      value: String(stats.byCategory[c]),
    })),
  ];
  const analysisCells: Array<{ label: string; value: string }> = [
    { label: "Analysed", value: String(stats.analysis.analysed) },
    { label: "→ SEND", value: String(stats.analysis.send) },
    { label: "→ HOLD", value: String(stats.analysis.hold) },
    { label: "→ SKIP", value: String(stats.analysis.skip) },
    { label: "→ NOT FOUND", value: String(stats.analysis.not_found) },
  ];
  const spaceCells: Array<{ label: string; value: string }> = [
    { label: "🚀 Space Candidates", value: String(stats.spaceCandidates) },
    { label: "💡 Space Ideas", value: String(stats.spaceIdeas) },
    { label: "Highest Space Score", value: stats.highestSpaceScore === null ? "—" : String(stats.highestSpaceScore) },
  ];
  const museCells: Array<{ label: string; value: string }> = [
    { label: "⤴ Muse evaluated", value: String(stats.muse.evaluated) },
    { label: "→ ADOPT", value: String(stats.muse.adopt) },
    { label: "→ TAKE-IDEAS", value: String(stats.muse.takeIdeas) },
    { label: "→ BUILD SKILL", value: String(stats.muse.buildSkill) },
    { label: "→ EXTEND SKILL", value: String(stats.muse.extendSkill) },
    { label: "→ TRIAL", value: String(stats.muse.trial) },
    { label: "→ SPACE", value: String(stats.muse.space) },
    { label: "→ SKIP", value: String(stats.muse.skip) },
  ];
  const integrateCells: Array<{ label: string; value: string }> = [
    { label: "🧩 Integrated into stack", value: String(stats.integrated) },
    { label: "🧩 Integrating now", value: String(stats.integrating) },
    { label: "🧩 Stack wins awaiting integrate", value: String(Math.max(0, stats.muse.stackWins - stats.integrated)) },
  ];
  return (
    <>
      <dl
        className="mt-5 grid grid-cols-2 gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-4 lg:grid-cols-8"
        style={{ borderRadius: "var(--radius)" }}
      >
        {cells.map((cell) => (
          <div key={cell.label} className="bg-[var(--surface)] px-3 py-2.5">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">
              {cell.label}
            </dt>
            <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">
              {cell.value}
            </dd>
          </div>
        ))}
      </dl>
      <dl
        className="mt-2 grid grid-cols-2 gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-5"
        style={{ borderRadius: "var(--radius)" }}
        aria-label="Git analysis counts"
      >
        {analysisCells.map((cell) => (
          <div key={cell.label} className="bg-[var(--surface)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">{cell.label}</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--text)]">{cell.value}</dd>
          </div>
        ))}
      </dl>
      <dl
        className="mt-2 grid grid-cols-2 gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-3"
        style={{ borderRadius: "var(--radius)" }}
        aria-label="Space Potential counts"
      >
        {spaceCells.map((cell) => (
          <div key={cell.label} className="bg-[var(--surface)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">{cell.label}</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--text)]">{cell.value}</dd>
          </div>
        ))}
      </dl>
      <dl
        className="mt-2 grid grid-cols-2 gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-4 lg:grid-cols-8"
        style={{ borderRadius: "var(--radius)" }}
        aria-label="Send to Muse verdict counts"
      >
        {museCells.map((cell) => (
          <div key={cell.label} className="bg-[var(--surface)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">{cell.label}</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--text)]">{cell.value}</dd>
          </div>
        ))}
      </dl>
      <dl
        className="mt-2 grid grid-cols-3 gap-px border border-[var(--border)] bg-[var(--border)]"
        style={{ borderRadius: "var(--radius)" }}
        aria-label="Integrate into stack counts"
      >
        {integrateCells.map((cell) => (
          <div key={cell.label} className="bg-[var(--surface)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">{cell.label}</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--text)]">{cell.value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/**
 * The SEND TO MUSE block on an X idea card: Muse's stack verdict for
 * the idea, the mandatory overlap line, the one-sentence value, the
 * cost/risk line, and — for BUILD SKILL / EXTEND SKILL — the skill draft
 * seed. Mirrors the project card's MuseEvalSection, adapted to an idea.
 */
function XMuseEvalSection({ idea }: { idea: XIdea }) {
  const [open, setOpen] = useState(false);
  const muse = idea.museEvalStatus;
  const verdict = idea.museVerdict;
  const seed = idea.museSkillSeed;
  const status = useQuery({
    queryKey: ["x-muse-eval-status", idea.id],
    queryFn: () => api.getXMuseEvalStatus({ ideaId: idea.id }),
    enabled: muse === "queued" || muse === "failed",
    refetchInterval: muse === "queued" ? 10_000 : false,
  });
  return (
    <div
      className="mt-4 border border-[var(--border)] bg-[var(--surface-alt)] p-3"
      style={{ borderRadius: "var(--radius)" }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <MonoLabel>⤴ Send to Muse — Stack Eval</MonoLabel>
        {muse === "done" && verdict && (
          <span
            className={`border px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.1em] ${museVerdictClasses(verdict)}`}
            style={{ borderRadius: "3px" }}
            aria-label={`Muse stack verdict ${verdict} for this X idea`}
          >
            {verdict}
          </span>
        )}
        {muse === "queued" && (
          <span className="font-mono text-[11px] text-[var(--accent)]" role="status">
            Queued — Muse is evaluating this idea against the stack…
          </span>
        )}
        {muse === "none" && (
          <span className="font-mono text-[11px] text-[var(--faint)]">Not evaluated</span>
        )}
        {muse === "failed" && (
          <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--red)]">FAILED</span>
        )}
        <span className="flex-1" />
        {muse === "done" && seed && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? "Hide the skill draft seed for this X idea" : "Show the skill draft seed for this X idea"}
            onClick={() => setOpen((v) => !v)}
            className="border border-[var(--border)] px-2.5 py-1 font-mono text-[11px] font-bold tracking-[0.06em] text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            style={{ borderRadius: "3px" }}
          >
            {open ? "▾ Hide skill seed" : "▸ Skill seed"}
          </button>
        )}
      </div>
      {muse === "done" && idea.museSummary && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{idea.museSummary}</p>
      )}
      {muse === "done" && idea.museOverlap.length > 0 && (
        <p className="mt-2 text-sm leading-relaxed">
          <MonoLabel>Overlaps&nbsp;&nbsp;</MonoLabel>
          <span className="text-[var(--text)]">
            {idea.museOverlap.map((o) => `${o.name} — ${overlapRelationLabel(o.relation)}`).join(" · ")}
          </span>
        </p>
      )}
      {muse === "done" && idea.museOverlap.length === 0 && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          <MonoLabel>Overlaps&nbsp;&nbsp;</MonoLabel>
          None found — the stack was checked (custom skills, connectors, banked rules) and nothing overlaps.
        </p>
      )}
      {muse === "done" && idea.museValue && (
        <p className="mt-2 text-sm leading-relaxed">
          <MonoLabel>Value if taken&nbsp;&nbsp;</MonoLabel>
          <span className="text-[var(--text)]">{idea.museValue}</span>
        </p>
      )}
      {muse === "done" && idea.museRisk && (
        <p className="mt-2 text-sm leading-relaxed">
          <MonoLabel>Cost / risk&nbsp;&nbsp;</MonoLabel>
          <span className="text-[var(--dim)]">{idea.museRisk}</span>
        </p>
      )}
      {muse === "failed" && (status.data?.error || idea.museSummary) && (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">{status.data?.error || idea.museSummary}</p>
      )}
      {muse === "done" && seed && open && (
        <div className="mt-3 space-y-2.5 border-t border-[var(--border)] pt-3">
          <p className="text-sm leading-relaxed">
            <MonoLabel>Skill seed&nbsp;&nbsp;</MonoLabel>
            <span className="font-mono font-bold text-[var(--accent)]">{seed.name}</span>
            <span className="text-[var(--dim)]"> — draft only; nothing is installed from this lane.</span>
          </p>
          {seed.rules.length > 0 && (
            <div>
              <MonoLabel>Rules it would carry</MonoLabel>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-[var(--text)]">
                {seed.rules.map((rule, i) => (
                  <li key={i}>{rule}</li>
                ))}
              </ol>
            </div>
          )}
          {seed.evidence && (
            <p className="text-sm leading-relaxed">
              <MonoLabel>Source evidence&nbsp;&nbsp;</MonoLabel>
              <span className="text-[var(--dim)]">{seed.evidence}</span>
            </p>
          )}
          {seed.boundary && (
            <p className="text-sm leading-relaxed">
              <MonoLabel>Boundary — must not duplicate&nbsp;&nbsp;</MonoLabel>
              <span className="text-[var(--text)]">{seed.boundary}</span>
            </p>
          )}
        </div>
      )}
      {muse === "done" && idea.museEvaluatedAt && (
        <p className="mt-2 font-mono text-[11px] text-[var(--faint)]">Evaluated {idea.museEvaluatedAt.slice(0, 10)}</p>
      )}
    </div>
  );
}

/**
 * The CREATE A SPACE block on an X idea card: the build pipeline strip
 * while a build is queued/building, the built Space's name + link when
 * done (with a Rebuild option), and the failure reason when failed.
 * Mirrors the project card's SpaceBuildSection.
 */
function XSpaceBuildSection({
  idea,
  onQueueBuild,
  buildPending,
}: {
  idea: XIdea;
  onQueueBuild: (id: number) => void;
  buildPending: boolean;
}) {
  const build = idea.spaceBuildStatus;
  const inFlight = build === "queued" || build === "building";
  const status = useQuery({
    queryKey: ["x-space-build-status", idea.id],
    queryFn: () => api.getXSpaceBuildStatus({ ideaId: idea.id }),
    enabled: inFlight,
    refetchInterval: inFlight ? 15_000 : false,
  });
  void status;
  if (build === "none") return null;
  return (
    <div
      className="mt-4 border border-[var(--accent-dim)] bg-[var(--surface-alt)] p-3"
      style={{ borderRadius: "var(--radius)" }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <MonoLabel>🏗️ Create a Space</MonoLabel>
        {build === "done" && (
          <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--green)]">✅ SPACE BUILT</span>
        )}
        {build === "failed" && (
          <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--red)]">⚠️ BUILD FAILED</span>
        )}
        {(build === "queued" || build === "building") && (
          <span className="font-mono text-[11px] text-[var(--accent)]" role="status">
            {build === "queued" ? "Queued — the builder is picking it up…" : "Building your Space…"}
          </span>
        )}
      </div>

      {(build === "queued" || build === "building" || build === "done") && (
        <ol className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1.5" aria-label="Space build pipeline">
          {BUILD_STEPS.map((step, idx) => {
            const state = buildStepState(build, idx);
            return (
              <li key={step} className="flex items-center gap-1.5">
                <span
                  className={`border px-1.5 py-0.5 font-mono text-[11px] ${
                    state === "done"
                      ? "border-[var(--green)] text-[var(--green)]"
                      : state === "active"
                        ? "border-[var(--accent)] font-bold text-[var(--accent)]"
                        : "border-[var(--border)] text-[var(--faint)]"
                  }`}
                  style={{ borderRadius: "3px" }}
                  aria-current={state === "active" ? "step" : undefined}
                >
                  {state === "done" ? "✓ " : ""}{step}
                </span>
                {idx < BUILD_STEPS.length - 1 && (
                  <span className="font-mono text-[11px] text-[var(--faint)]" aria-hidden="true">→</span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {build === "done" && (
        <div className="mt-3">
          {idea.spaceBuildName && (
            <p className="text-sm font-bold text-[var(--text)]">{idea.spaceBuildName}</p>
          )}
          {idea.spaceBuildNotes && (
            <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{idea.spaceBuildNotes}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {idea.spaceBuildUrl && (
              <a
                href={idea.spaceBuildUrl}
                target="_blank"
                rel="noreferrer"
                className="border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85"
                style={{ borderRadius: "var(--radius)" }}
                aria-label={`Open the built Space ${idea.spaceBuildName || idea.spaceBuildSlug}`}
              >
                OPEN THE SPACE →
              </a>
            )}
            <button
              type="button"
              disabled={buildPending}
              onClick={() => onQueueBuild(idea.id)}
              aria-label="Rebuild the Space for this X idea"
              className="font-mono text-xs text-[var(--dim)] underline-offset-4 transition-colors hover:text-[var(--accent)] disabled:opacity-50"
            >
              ↻ Rebuild
            </button>
          </div>
          {idea.spaceBuildCompletedAt && (
            <p className="mt-2 font-mono text-[11px] text-[var(--faint)]">Built {idea.spaceBuildCompletedAt.slice(0, 10)}</p>
          )}
        </div>
      )}

      {build === "failed" && (
        <div className="mt-2">
          {idea.spaceBuildNotes && (
            <p className="text-sm leading-relaxed text-[var(--dim)]">{idea.spaceBuildNotes}</p>
          )}
          <p className="mt-1 font-mono text-[11px] text-[var(--faint)]">Tap ⚠️ BUILD FAILED — Retry below to run the build again.</p>
        </div>
      )}
    </div>
  );
}

/**
 * The action button for an X idea marked QUEUED with the Board. A row
 * queued without a dispatch record (`getXBoardStatus` says "none") was
 * never sent anywhere, so offer the dispatch instead of a dead label.
 */
function QueuedXBoardButton({
  idea,
  onQueueBoard,
  boardPending,
}: {
  idea: XIdea;
  onQueueBoard: (id: number) => void;
  boardPending: boolean;
}) {
  const status = useQuery({
    queryKey: ["x-board-status", idea.id],
    queryFn: () => api.getXBoardStatus({ id: idea.id }),
    refetchInterval: 10_000,
  });
  if (status.data?.status === "none") {
    return (
      <button
        type="button"
        disabled={boardPending}
        onClick={() => onQueueBoard(idea.id)}
        aria-label="Send this X idea to the Board swarm for a review"
        className="border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
        style={{ borderRadius: "var(--radius)" }}
      >
        ⚡ SEND TO BOARD
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled
      aria-label="This X idea is with the Board swarm"
      className="cursor-wait border border-[var(--accent-dim)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] opacity-80"
      style={{ borderRadius: "var(--radius)" }}
    >
      QUEUED — the Board is on it
    </button>
  );
}

function XIdeaCard({
  idea,
  onFlag,
  onQueueMuse,
  onQueueBuild,
  onQueueBoard,
  onQueueIntegrate,
  flagPending,
  musePending,
  buildPending,
  boardPending,
  integratePending,
}: {
  idea: XIdea;
  onFlag: (id: number, flag: XIdea["flag"]) => void;
  onQueueMuse: (id: number) => void;
  onQueueBuild: (id: number) => void;
  onQueueBoard: (id: number) => void;
  onQueueIntegrate: (id: number, mode: IntegrateMode) => void;
  flagPending: boolean;
  musePending: boolean;
  buildPending: boolean;
  boardPending: boolean;
  integratePending: boolean;
}) {
  const shortlisted = idea.flag === "shortlist";
  const dismissed = idea.flag === "dismissed";
  return (
    <article
      className={`border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 ${dismissed ? "opacity-55" : ""}`}
      style={{ borderRadius: "var(--radius)" }}
    >
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <a
          href={idea.postUrl}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-base font-bold break-all text-[var(--accent)] underline-offset-4 hover:underline"
          aria-label={`Open post by ${idea.authorHandle ? `@${idea.authorHandle}` : idea.authorName} on X`}
        >
          {idea.authorName || (idea.authorHandle ? `@${idea.authorHandle}` : "X post")}
          {idea.authorHandle && idea.authorName ? (
            <span className="ml-2 text-sm font-normal text-[var(--dim)]">@{idea.authorHandle}</span>
          ) : null}
        </a>
        {shortlisted && (
          <span className="text-[var(--accent)]" aria-label="Shortlisted">★</span>
        )}
        {dismissed && (
          <span className="font-mono text-[11px] tracking-[0.14em] text-[var(--faint)] uppercase">
            Dismissed
          </span>
        )}
        <span className="flex-1" />
        <span className="font-mono text-[11px] tracking-[0.14em] text-[var(--faint)] uppercase">
          𝕏 idea
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-xs text-[var(--dim)]">
        <span
          className="border border-[var(--border)] bg-[var(--surface-alt)] px-1.5 py-0.5 text-[var(--text)]"
          style={{ borderRadius: "3px" }}
        >
          {idea.category}
        </span>
        {idea.postedDate && <span>posted {idea.postedDate}</span>}
        <span aria-label={`${idea.likes} likes`}>♥ {idea.likes.toLocaleString()}</span>
        <span aria-label={`${idea.reposts} reposts`}>↻ {idea.reposts.toLocaleString()}</span>
        {idea.views > 0 && (
          <span aria-label={`${idea.views} views`}>◉ {idea.views.toLocaleString()}</span>
        )}
        <span>found {idea.reportedDate}</span>
      </div>

      <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap text-[var(--text)]">
        {idea.postText}
      </p>

      {idea.ideaSummary && (
        <div
          className="mt-4 border border-[var(--accent-dim)] bg-[var(--surface-alt)] p-3"
          style={{ borderRadius: "var(--radius)" }}
        >
          <MonoLabel>Why this is an idea</MonoLabel>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{idea.ideaSummary}</p>
          {idea.searchQuery && (
            <p className="mt-2 font-mono text-[11px] text-[var(--faint)]">
              Search: “{idea.searchQuery}”
            </p>
          )}
        </div>
      )}

      {idea.linkedRepo && (
        <p className="mt-3 text-sm">
          <MonoLabel>Repo mentioned&nbsp;&nbsp;</MonoLabel>
          {idea.linkedRepoUrl ? (
            <a
              href={idea.linkedRepoUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono font-bold break-all text-[var(--accent)] underline-offset-4 hover:underline"
              aria-label={`Open ${idea.linkedRepo} on GitHub`}
            >
              {idea.linkedRepo}
            </a>
          ) : (
            <span className="font-mono text-[var(--text)]">{idea.linkedRepo}</span>
          )}
          <span className="ml-2 text-xs text-[var(--dim)]">
            — check it on the GitHub board or Scan Now to dig in
          </span>
        </p>
      )}

      {/* SEND TO MUSE — does this idea add value to our stack? */}
      <XMuseEvalSection idea={idea} />

      {/* INTEGRATE INTO STACK — actually take / steal / build it in */}
      <IntegrateSection
        status={idea.integrateStatus}
        mode={idea.integrateMode}
        summary={idea.integrateSummary}
        artifacts={idea.integrateArtifacts}
        completedAt={idea.integrateCompletedAt}
        verdict={idea.museVerdict}
        subjectLabel={idea.linkedRepo || `X idea by ${idea.authorHandle ? `@${idea.authorHandle}` : idea.authorName}`}
        onIntegrate={(mode) => onQueueIntegrate(idea.id, mode)}
        integratePending={integratePending}
        statusQueryKey={`x-integrate-status-${idea.id}`}
        fetchStatus={() => api.getXIntegrateStatus({ ideaId: idea.id })}
      />

      {/* CREATE A SPACE — build state, pipeline, built-Space link */}
      <XSpaceBuildSection idea={idea} onQueueBuild={onQueueBuild} buildPending={buildPending} />

      {/* Board swarm verdict */}
      {idea.boardStatus === "DONE" && idea.boardSummary && (
        <div
          className="mt-4 border border-[var(--accent-dim)] bg-[var(--surface-alt)] p-3"
          style={{ borderRadius: "var(--radius)" }}
        >
          <MonoLabel>Board verdict — Board swarm · QA'd by Muse</MonoLabel>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{idea.boardSummary}</p>
          {idea.boardRef && (
            <p className="mt-2 font-mono text-[11px] leading-relaxed break-all text-[var(--faint)]">
              Swarm tasks (Vercel Board · general): {idea.boardRef}
            </p>
          )}
        </div>
      )}
      {idea.boardStatus === "FAILED" && idea.boardSummary && (
        <div
          className="mt-4 border border-[var(--border)] bg-[var(--surface-alt)] p-3"
          style={{ borderRadius: "var(--radius)" }}
        >
          <MonoLabel>Board review failed</MonoLabel>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{idea.boardSummary}</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={flagPending}
          onClick={() => onFlag(idea.id, shortlisted ? "none" : "shortlist")}
          aria-label={shortlisted ? `Remove this X idea from the shortlist` : `Shortlist this X idea`}
          className="border border-[var(--border)] px-3 py-1.5 font-mono text-xs text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
          style={{ borderRadius: "var(--radius)" }}
        >
          {shortlisted ? "★ Shortlisted" : "☆ Shortlist"}
        </button>
        {dismissed ? (
          <button
            type="button"
            disabled={flagPending}
            onClick={() => onFlag(idea.id, "none")}
            aria-label="Restore this X idea"
            className="border border-[var(--border)] px-3 py-1.5 font-mono text-xs text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
            style={{ borderRadius: "var(--radius)" }}
          >
            Restore
          </button>
        ) : (
          <button
            type="button"
            disabled={flagPending}
            onClick={() => onFlag(idea.id, "dismissed")}
            aria-label="Dismiss this X idea"
            className="border border-[var(--border)] px-3 py-1.5 font-mono text-xs text-[var(--dim)] transition-colors hover:border-[var(--red)] hover:text-[var(--red)] disabled:opacity-50"
            style={{ borderRadius: "var(--radius)" }}
          >
            Dismiss
          </button>
        )}
        <span className="flex-1" />

        {idea.integrateStatus === "queued" || idea.integrateStatus === "running" ? (
          <button
            type="button"
            disabled
            aria-label="Integration for this X idea is in progress"
            className="cursor-wait border px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] opacity-80"
            style={{ borderRadius: "var(--radius)", borderColor: "var(--green)", color: "var(--green)" }}
          >
            🧩 INTEGRATING…
          </button>
        ) : idea.integrateStatus === "done" ? (
          <button
            type="button"
            disabled
            aria-label="This X idea is integrated into the stack"
            className="border px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] opacity-90"
            style={{ borderRadius: "var(--radius)", borderColor: "var(--green)", color: "var(--green)" }}
          >
            ✅ INTEGRATED
          </button>
        ) : (
          <button
            type="button"
            disabled={integratePending}
            onClick={() => onQueueIntegrate(idea.id, "auto")}
            aria-label="Integrate this X idea into the stack — take, steal, build skill or adopt based on its Muse verdict"
            className="border px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{ borderRadius: "var(--radius)", borderColor: "var(--green)", background: "var(--green)" }}
          >
            🧩 INTEGRATE INTO STACK
          </button>
        )}

        {idea.museEvalStatus === "queued" ? (
          <button
            type="button"
            disabled
            aria-label="Muse stack evaluation for this X idea is queued"
            className="cursor-wait border border-[var(--accent-dim)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] opacity-80"
            style={{ borderRadius: "var(--radius)" }}
          >
            ⤴ EVALUATING…
          </button>
        ) : (
          <button
            type="button"
            disabled={musePending}
            onClick={() => onQueueMuse(idea.id)}
            aria-label="Send this X idea to Muse for a stack evaluation"
            className={
              idea.museEvalStatus === "done" || idea.museEvalStatus === "failed"
                ? "border border-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-50"
                : "border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
            }
            style={{ borderRadius: "var(--radius)" }}
          >
            {idea.museEvalStatus === "done" ? "⤴ RE-EVALUATE" : idea.museEvalStatus === "failed" ? "⤴ EVALUATE AGAIN" : "⤴ SEND TO MUSE"}
          </button>
        )}

        {idea.spaceBuildStatus === "queued" || idea.spaceBuildStatus === "building" ? (
          <button
            type="button"
            disabled
            aria-label="A Space build for this X idea is in progress"
            className="cursor-wait border border-[var(--accent-dim)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] opacity-80"
            style={{ borderRadius: "var(--radius)" }}
          >
            🏗️ QUEUED — Building your Space…
          </button>
        ) : idea.spaceBuildStatus === "done" ? (
          <button
            type="button"
            disabled
            aria-label="The Space for this X idea is built"
            className="border border-[var(--green)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--green)] opacity-90"
            style={{ borderRadius: "var(--radius)" }}
          >
            ✅ SPACE BUILT
          </button>
        ) : (
          <button
            type="button"
            disabled={buildPending}
            onClick={() => onQueueBuild(idea.id)}
            aria-label={
              idea.spaceBuildStatus === "failed"
                ? "Retry building a Space from this X idea"
                : "Create a Space from this X idea — one tap approves the build"
            }
            className={
              idea.spaceBuildStatus === "failed"
                ? "border border-[var(--red)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--red)] transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-50"
                : idea.museVerdict === "SPACE"
                  ? "border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
                  : "border border-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--accent)] transition-colors hover:bg-[var(--surface-alt)] disabled:opacity-50"
            }
            style={{ borderRadius: "var(--radius)" }}
          >
            {idea.spaceBuildStatus === "failed" ? "⚠️ BUILD FAILED — Retry" : "🏗️ CREATE A SPACE"}
          </button>
        )}

        {idea.boardStatus === "QUEUED" ? (
          <QueuedXBoardButton idea={idea} onQueueBoard={onQueueBoard} boardPending={boardPending} />
        ) : (
          <button
            type="button"
            disabled={boardPending}
            onClick={() => onQueueBoard(idea.id)}
            aria-label="Send this X idea to the Board swarm for a review"
            className="border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{ borderRadius: "var(--radius)" }}
          >
            {idea.boardStatus === "DONE" || idea.boardStatus === "FAILED" ? "↻ SEND TO BOARD AGAIN" : "⚡ SEND TO BOARD"}
          </button>
        )}

        <a
          href={idea.postUrl}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-xs font-bold tracking-[0.08em] text-[var(--accent)] underline-offset-4 hover:underline"
          aria-label="Open the original post on X"
        >
          OPEN POST →
        </a>
      </div>
    </article>
  );
}

function XStatsStrip({ stats }: { stats: XStats }) {
  const cells: Array<{ label: string; value: string }> = [
    { label: "X ideas", value: String(stats.totalIdeas) },
    { label: "Last X search", value: stats.lastReportedDate ?? "—" },
    { label: "Shortlisted", value: String(stats.shortlisted) },
    ...CATEGORIES.map((c) => ({ label: c, value: String(stats.byCategory[c]) })),
  ];
  const laneCells: Array<{ label: string; value: string }> = [
    { label: "⤴ Muse evaluated", value: String(stats.museEvaluated) },
    { label: "⤴ Stack wins", value: String(stats.museStackWins) },
    { label: "⚡ Board verdicts", value: String(stats.boardDone) },
    { label: "🏗️ Spaces built", value: String(stats.spacesBuilt) },
    { label: "🧩 Integrated", value: String(stats.integrated) },
    { label: "🧩 Integrating", value: String(stats.integrating) },
  ];
  return (
    <>
      <dl
        className="mt-5 grid grid-cols-2 gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-4 lg:grid-cols-8"
        style={{ borderRadius: "var(--radius)" }}
      >
        {cells.map((cell) => (
          <div key={cell.label} className="bg-[var(--surface)] px-3 py-2.5">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">{cell.label}</dt>
            <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{cell.value}</dd>
          </div>
        ))}
      </dl>
      <dl
        className="mt-2 grid grid-cols-2 gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-3 lg:grid-cols-6"
        style={{ borderRadius: "var(--radius)" }}
        aria-label="X idea lane counts"
      >
        {laneCells.map((cell) => (
          <div key={cell.label} className="bg-[var(--surface)] px-3 py-2">
            <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">{cell.label}</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-[var(--text)]">{cell.value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

type ReplicationManifestData = ApiResponse<typeof api, "getReplicationManifest">;
type ReplicationKit = NonNullable<
  ApiResponse<typeof api, "getReplicationKitStatus">["kit"]
>;

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

// The ⧉ Replicate panel: renders ONLY from the stored manifest served by
// getReplicationManifest. Kits are shared by ONE here.now PAGE link — the
// "Give to Muse" tap queues a kit job; when it's done the panel shows the
// page URL as a copyable link with its ~24h expiry note.
function ReplicatePanel() {
  const queryClient = useQueryClient();
  const [promptCopied, setPromptCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [queueError, setQueueError] = useState<string | null>(null);

  const manifestQuery = useQuery({
    queryKey: ["replication-manifest"],
    queryFn: () => api.getReplicationManifest({}),
  });
  const kitStatus = useQuery({
    queryKey: ["replication-kit-status"],
    queryFn: () => api.getReplicationKitStatus({}),
    refetchInterval: (q) => {
      const s = q.state.data?.kit?.status;
      return s === "queued" || s === "assembling" ? 10_000 : false;
    },
  });

  const queueMutation = useMutation({
    mutationFn: async () => await api.queueReplicationKit({}),
    onSuccess: (data) => {
      setQueueError(null);
      queryClient.setQueryData(["replication-kit-status"], { kit: data.kit });
      void queryClient.invalidateQueries({
        queryKey: ["replication-kit-status"],
      });
    },
    onError: (error) => setQueueError(error.message),
  });

  const data: ReplicationManifestData | undefined = manifestQuery.data;
  const manifest = data?.manifest ?? null;
  const kit: ReplicationKit | null = kitStatus.data?.kit ?? null;
  const assembling =
    kit?.status === "queued" ||
    kit?.status === "assembling" ||
    queueMutation.isPending;

  return (
    <section
      aria-label="Replicate this Space"
      className="mt-5 border border-[var(--accent-dim)] bg-[var(--surface)] p-4"
      style={{ borderRadius: "var(--radius)" }}
    >
      <MonoLabel>⧉ Replicate</MonoLabel>
      {manifestQuery.isPending ? (
        <p className="mt-2 font-mono text-xs text-[var(--dim)]" role="status">
          Loading the replication kit…
        </p>
      ) : !manifest ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
          Replication kit being prepared
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">
            A kit to rebuild this Space in another Muse account — on their
            own keys.
          </p>

          <div className="mt-4">
            <MonoLabel>Skills it needs</MonoLabel>
            <ul className="mt-2 space-y-2">
              {manifest.skillsCore.map((skill) => (
                <li key={skill.name} className="text-sm leading-relaxed">
                  <span className="font-mono font-bold text-[var(--text)]">
                    {skill.name}
                  </span>{" "}
                  <span className="text-[var(--dim)]">— {skill.purpose}</span>
                </li>
              ))}
            </ul>
            {manifest.skillsSupporting.length > 0 && (
              <>
                <p className="mt-3 font-mono text-[11px] tracking-[0.14em] text-[var(--faint)] uppercase">
                  Supporting
                </p>
                <ul className="mt-2 space-y-2">
                  {manifest.skillsSupporting.map((skill) => (
                    <li key={skill.name} className="text-sm leading-relaxed">
                      <span className="font-mono font-bold text-[var(--text)]">
                        {skill.name}
                      </span>{" "}
                      <span className="text-[var(--dim)]">
                        — {skill.purpose}
                      </span>
                      <span className="block text-xs text-[var(--faint)]">
                        Fallback: {skill.fallback}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="mt-4">
            <MonoLabel>API keys it uses</MonoLabel>
            <ul className="mt-2 space-y-2">
              {manifest.keys.map((key) => (
                <li key={key.service} className="text-sm leading-relaxed">
                  <span className="font-mono font-bold text-[var(--text)]">
                    {key.service}
                  </span>{" "}
                  <span
                    className={`inline-block border px-1.5 py-0.5 align-middle font-mono text-[10px] font-bold tracking-[0.08em] uppercase ${
                      key.required
                        ? "border-[var(--accent)] text-[var(--accent)]"
                        : "border-[var(--border)] text-[var(--dim)]"
                    }`}
                    style={{ borderRadius: "var(--radius)" }}
                  >
                    {key.required ? "Required" : "Optional"}
                  </span>
                  <span className="block text-xs text-[var(--dim)]">
                    {key.note}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label="Copy the full build prompt"
              onClick={() => {
                void copyToClipboard(data?.buildPrompt ?? "").then((ok) => {
                  if (ok) {
                    setPromptCopied(true);
                    window.setTimeout(() => setPromptCopied(false), 2000);
                  }
                });
              }}
              className="border border-[var(--border)] px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
              style={{ borderRadius: "var(--radius)" }}
            >
              {promptCopied ? "✓ Copied" : "⧉ Copy Build Prompt"}
            </button>
            {kit?.status !== "done" && (
              <button
                type="button"
                disabled={assembling}
                aria-label="Queue a replication kit and get its here.now handoff link"
                onClick={() => queueMutation.mutate()}
                className="border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60"
                style={{ borderRadius: "var(--radius)" }}
              >
                {kit?.status === "failed"
                  ? "Try again"
                  : "Give to Muse — here.now link"}
              </button>
            )}
          </div>

          {assembling && (
            <p className="mt-3 font-mono text-xs text-[var(--accent)]" role="status">
              Kit being assembled by Muse…
            </p>
          )}
          {kit?.status === "done" && kit.kitUrl && (
            <div className="mt-3">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={kit.kitUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate font-mono text-sm text-[var(--accent)] underline-offset-4 hover:underline"
                  aria-label="Open the replication kit handoff page"
                >
                  {kit.kitUrl}
                </a>
                <button
                  type="button"
                  aria-label="Copy the replication kit link"
                  onClick={() => {
                    void copyToClipboard(kit.kitUrl ?? "").then((ok) => {
                      if (ok) {
                        setLinkCopied(true);
                        window.setTimeout(() => setLinkCopied(false), 2000);
                      }
                    });
                  }}
                  className="border border-[var(--border)] px-3 py-1.5 font-mono text-xs font-bold tracking-[0.06em] text-[var(--text)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  style={{ borderRadius: "var(--radius)" }}
                >
                  {linkCopied ? "✓ Copied" : "Copy"}
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
                Temporary handoff page — expires in about 24 hours. Send this
                link to the other Muse; it rebuilds the Space from there.
              </p>
            </div>
          )}
          {kit?.status === "failed" && (
            <p className="mt-3 font-mono text-xs text-[var(--red)]" role="alert">
              Kit assembly failed —{" "}
              {kit.error || "the assembler didn't report a reason."} Tap Try
              again to queue a fresh kit.
            </p>
          )}
          {queueError && (
            <p className="mt-3 font-mono text-xs text-[var(--red)]" role="alert">
              {queueError}
            </p>
          )}
        </>
      )}
    </section>
  );
}

type DispatchData = ApiResponse<typeof api, "getGitSearchDispatchStatus">["dispatch"];
type DispatchTarget = DispatchData["target"];
type DispatchScope = DispatchData["scope"];

const DISPATCH_SCOPE_LABELS: Record<DispatchScope, string> = {
  shortlist: "Shortlist",
  space_candidates: "Space Candidates",
  stack_wins: "Stack Wins",
  all: "Whole board",
};

const DISPATCH_COUNT_KEYS: Record<
  DispatchScope,
  "shortlist" | "spaceCandidates" | "stackWins" | "all"
> = {
  shortlist: "shortlist",
  space_candidates: "spaceCandidates",
  stack_wins: "stackWins",
  all: "all",
};

// The ⤴ SEND TO MUSE panel (Dave's order 2026-11-29): one tap sends a set
// from this board straight to Muse to work — the fastest path to done —
// or to Joe as the alternative target. The dispatch runs as a background
// task (queueGitSearchDispatch) and its write-back summary lands here via
// getGitSearchDispatchStatus polling.
function SendToMusePanel({
  counts,
}: {
  counts: { shortlist: number; spaceCandidates: number; stackWins: number; all: number } | null;
}) {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<DispatchTarget>("muse");
  const [scope, setScope] = useState<DispatchScope>("shortlist");
  const [sendError, setSendError] = useState<string | null>(null);

  const dispatchStatus = useQuery({
    queryKey: ["git-search-dispatch-status"],
    queryFn: () => api.getGitSearchDispatchStatus({}),
    refetchInterval: (q) => {
      const s = q.state.data?.dispatch.status;
      return s === "QUEUED" || s === "RUNNING" ? 10_000 : false;
    },
  });
  const dispatch: DispatchData | null =
    dispatchStatus.data && dispatchStatus.data.dispatch.status !== "none"
      ? dispatchStatus.data.dispatch
      : null;
  const inFlight =
    dispatch?.status === "QUEUED" || dispatch?.status === "RUNNING";

  const sendMutation = useMutation({
    mutationFn: async (args: { target: DispatchTarget; scope: DispatchScope }) =>
      await api.queueGitSearchDispatch(args),
    onSuccess: (data) => {
      setSendError(null);
      queryClient.setQueryData(["git-search-dispatch-status"], data);
      void queryClient.invalidateQueries({ queryKey: ["git-search-dispatch-status"] });
    },
    onError: (error) => setSendError(error.message),
  });

  const scopeOptions: Array<{ key: DispatchScope; label: string; blurb: string }> = [
    { key: "shortlist", label: "☆ Shortlist", blurb: "The projects you starred — your own picks, first." },
    { key: "space_candidates", label: "🚀 Space Candidates", blurb: "SPACE_CANDIDATE + SPACE_IDEA scores, best first." },
    { key: "stack_wins", label: "⤴ Stack Wins", blurb: "Muse verdicts ADOPT / TAKE-IDEAS / BUILD SKILL / EXTEND SKILL." },
    { key: "all", label: "Whole board", blurb: "Everything not dismissed, newest first (max 25)." },
  ];
  const selectedCount = counts ? counts[DISPATCH_COUNT_KEYS[scope]] : null;
  const sendDisabled =
    inFlight || sendMutation.isPending || (counts !== null && (selectedCount ?? 0) === 0);

  return (
    <section
      aria-label="Send Git Search to Muse or Joe"
      className="mt-5 border border-[var(--accent)] bg-[var(--surface)] p-4"
      style={{ borderRadius: "var(--radius)" }}
    >
      <MonoLabel>⤴ Send to Muse — fastest path to done</MonoLabel>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text)]">
        One tap hands a set from this board straight to Muse to work — the
        evaluations queued, the ideas banked, the drafts made — instead of
        triaging cards one by one. Or send it to Joe and he turns the picks
        into business builds and episode angles. Nothing installs, publishes,
        sends, or spends either way; those stay your per-item tap.
      </p>

      <div className="mt-4">
        <MonoLabel>Send to</MonoLabel>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Choose who receives the dispatch">
          <button
            type="button"
            aria-pressed={target === "muse"}
            onClick={() => setTarget("muse")}
            className={`border px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] ${
              target === "muse"
                ? "border-[var(--accent)] bg-[var(--accent)] text-black"
                : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
            }`}
            style={{ borderRadius: "var(--radius)" }}
          >
            ⤴ Muse
          </button>
          <button
            type="button"
            aria-pressed={target === "joe"}
            onClick={() => setTarget("joe")}
            className={`border px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] ${
              target === "joe"
                ? "border-[var(--accent)] bg-[var(--accent)] text-black"
                : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
            }`}
            style={{ borderRadius: "var(--radius)" }}
          >
            🎙️ Joe
          </button>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
          {target === "muse"
            ? "Muse — stack owner. Queues the missing evaluations, banks TAKE-IDEAS rules, drafts BUILD SKILL seeds, and preps a brief for anything that needs your tap."
            : "Joe — Jobless Joe. Ranks the set for SMB owners, drafts the Joe Builds It Live angle for the top pick, and lines up the rest as builds and content. Drafts only — nothing posts or goes out."}
        </p>
      </div>

      <div className="mt-4">
        <MonoLabel>Send this set</MonoLabel>
        <div className="mt-2 grid gap-2 sm:grid-cols-2" role="group" aria-label="Choose which projects to send">
          {scopeOptions.map((opt) => {
            const count = counts ? counts[DISPATCH_COUNT_KEYS[opt.key]] : null;
            const empty = count !== null && count === 0;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={scope === opt.key}
                disabled={empty}
                onClick={() => setScope(opt.key)}
                className={`border px-3 py-2 text-left ${
                  scope === opt.key
                    ? "border-[var(--accent)] bg-[var(--surface-alt)]"
                    : "border-[var(--border)] hover:border-[var(--accent-dim)]"
                } disabled:cursor-not-allowed disabled:opacity-45`}
                style={{ borderRadius: "var(--radius)" }}
              >
                <span className="font-mono text-xs font-bold tracking-[0.06em] text-[var(--text)]">
                  {opt.label}
                  {count !== null ? ` (${count})` : ""}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-[var(--dim)]">
                  {empty ? "Empty right now — nothing to send." : opt.blurb}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={sendDisabled}
          onClick={() => sendMutation.mutate({ target, scope })}
          aria-label={`Send the ${DISPATCH_SCOPE_LABELS[scope]} set to ${target === "muse" ? "Muse" : "Joe"}`}
          className="border border-[var(--accent)] bg-[var(--accent)] px-5 py-2.5 font-mono text-sm font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60"
          style={{ borderRadius: "var(--radius)" }}
        >
          {inFlight || sendMutation.isPending
            ? "SENDING…"
            : `⤴ SEND${selectedCount !== null ? ` ${selectedCount}` : ""} TO ${target === "muse" ? "MUSE" : "JOE"} →`}
        </button>
        {inFlight && dispatch && (
          <span className="font-mono text-xs text-[var(--accent)]" role="status">
            {dispatch.status === "QUEUED" ? "Queued" : "Working"} — {dispatch.itemCount ?? dispatch.itemRepos.length}{" "}
            project{(dispatch.itemCount ?? dispatch.itemRepos.length) === 1 ? "" : "s"} with{" "}
            {dispatch.target === "muse" ? "Muse" : "Joe"}…
          </span>
        )}
      </div>

      {sendError && (
        <p className="mt-3 font-mono text-xs text-[var(--red)]" role="alert">
          {sendError}
        </p>
      )}

      {dispatch && !inFlight && dispatch.status === "DONE" && (
        <div
          className="mt-4 border border-[var(--border)] bg-[var(--surface-alt)] p-3"
          style={{ borderRadius: "var(--radius)" }}
        >
          <MonoLabel>
            Last dispatch — {dispatch.target === "muse" ? "⤴ Muse" : "🎙️ Joe"} ·{" "}
            {DISPATCH_SCOPE_LABELS[dispatch.scope]} · {dispatch.itemCount ?? dispatch.itemRepos.length} sent
            {dispatch.completedAt ? ` · ${dispatch.completedAt.slice(0, 10)}` : ""}
          </MonoLabel>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{dispatch.summary}</p>
          {dispatch.itemRepos.length > 0 && (
            <p className="mt-2 font-mono text-[11px] leading-relaxed break-all text-[var(--faint)]">
              Sent: {dispatch.itemRepos.join(", ")}
            </p>
          )}
        </div>
      )}
      {dispatch && dispatch.status === "FAILED" && (
        <p className="mt-3 font-mono text-xs text-[var(--red)]" role="alert">
          Last dispatch to {dispatch.target === "muse" ? "Muse" : "Joe"} failed —{" "}
          {dispatch.error || dispatch.summary || "the dispatch didn't report a reason."} Tap Send to try again.
        </p>
      )}
    </section>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<"github" | "x" | "space" | "stack" | "integrated">("github");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [showDismissed, setShowDismissed] = useState(false);
  // Winners-only is the board's default (Dave's order 2026-12-02): only
  // stack winners (ADOPT / TAKE-IDEAS / BUILD SKILL / EXTEND SKILL) plus
  // rows still moving through the auto-analyse pipeline are shown;
  // everything else sits behind the "Show everything" toggle.
  const [winnersOnly, setWinnersOnly] = useState(true);
  const [xQuery, setXQuery] = useState("");
  const [xCategory, setXCategory] = useState<Category | null>(null);
  const [xShowDismissed, setXShowDismissed] = useState(false);
  const [xWinnersOnly, setXWinnersOnly] = useState(true);
  const [xTopic, setXTopic] = useState("");
  const [repoQuery, setRepoQuery] = useState("");
  const [repoQueryMessage, setRepoQueryMessage] = useState<string | null>(null);
  const [repoQueryError, setRepoQueryError] = useState<string | null>(null);
  const [replicateOpen, setReplicateOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);

  const stats = useQuery({
    queryKey: ["scan-stats"],
    queryFn: () => api.getScanStats({}),
  });

  const projects = useQuery({
    queryKey: [
      "projects",
      { query, category: category ?? "all", includeDismissed: showDismissed, winnersOnly },
    ],
    queryFn: () =>
      api.getProjects({
        query: query.trim() === "" ? undefined : query.trim(),
        category: category ?? undefined,
        includeDismissed: showDismissed,
        winnersOnly,
      }),
    // While a swarm run, a git analysis, a Space Potential evaluation, a
    // Space build, a Muse stack evaluation, or an integration is in flight
    // on a visible card, poll so the result lands on its own.
    refetchInterval: (q) =>
      q.state.data?.projects.some(
        (p) =>
          p.usefulStatus === "QUEUED" ||
          p.analysisStatus === "queued" ||
          p.analysisStatus === "running" ||
          p.spaceStatus === "queued" ||
          p.spaceBuildStatus === "queued" ||
          p.spaceBuildStatus === "building" ||
          p.museEvalStatus === "queued" ||
          p.integrateStatus === "queued" ||
          p.integrateStatus === "running",
      )
        ? 10_000
        : false,
  });

  const flagMutation = useMutation({
    mutationFn: async (args: { id: number; flag: Project["flag"] }) =>
      await api.setProjectFlag(args),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["space-candidates"] });
      void queryClient.invalidateQueries({ queryKey: ["stack-wins"] });
      void queryClient.invalidateQueries({ queryKey: ["integrated"] });
    },
  });

  const spaceMutation = useMutation({
    mutationFn: async (projectId: number) => await api.queueSpacePotential({ projectId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
      void queryClient.invalidateQueries({ queryKey: ["space-candidates"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
    },
    onError: (error) => setRepoQueryError(error.message),
  });

  const buildMutation = useMutation({
    mutationFn: async (projectId: number) => await api.queueSpaceBuild({ projectId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
      void queryClient.invalidateQueries({ queryKey: ["space-candidates"] });
    },
    onError: (error) => setRepoQueryError(error.message),
  });

  const spaceCandidates = useQuery({
    queryKey: ["space-candidates"],
    queryFn: () => api.getSpaceCandidates({}),
  });

  const museMutation = useMutation({
    mutationFn: async (projectId: number) => await api.queueMuseEval({ projectId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
      void queryClient.invalidateQueries({ queryKey: ["stack-wins"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
    },
    onError: (error) => setRepoQueryError(error.message),
  });

  const stackWins = useQuery({
    queryKey: ["stack-wins"],
    queryFn: () => api.getStackWins({}),
  });

  const integrateMutation = useMutation({
    mutationFn: async (args: { projectId: number; mode: IntegrateMode }) => await api.queueIntegrate(args),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
      void queryClient.invalidateQueries({ queryKey: ["stack-wins"] });
      void queryClient.invalidateQueries({ queryKey: ["integrated"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
    },
    onError: (error) => setRepoQueryError(error.message),
  });

  const integrated = useQuery({
    queryKey: ["integrated"],
    queryFn: () => api.getIntegrated({}),
    refetchInterval: (q) =>
      q.state.data?.projects.some((p) => p.integrateStatus === "queued" || p.integrateStatus === "running") ? 10_000 : false,
  });

  const usefulMutation = useMutation({
    mutationFn: async (id: number) => await api.queueUsefulCheck({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
    },
  });

  const analysisMutation = useMutation({
    mutationFn: async (id: number) => await api.queueRepoAnalysis({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
    },
    onError: (error) => setRepoQueryError(error.message),
  });

  // Auto-analyse sweep: drains the pipeline backlog (unanalysed projects,
  // SEND/HOLD projects awaiting their stack eval, unevaluated X ideas) in
  // capped batches. Fired by the panel button, and automatically whenever
  // the pipeline is idle with backlog waiting (see the driver effect
  // below) — new finds chain themselves, this catches everything else.
  const [autoError, setAutoError] = useState<string | null>(null);
  const autoMutation = useMutation({
    mutationFn: async (limit: number) => await api.autoAnalyzeBoard({ limit }),
    onSuccess: () => {
      setAutoError(null);
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
      void queryClient.invalidateQueries({ queryKey: ["x-ideas"] });
      void queryClient.invalidateQueries({ queryKey: ["x-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["x-board-counts"] });
      void queryClient.invalidateQueries({ queryKey: ["stack-wins"] });
    },
    onError: (error) => setAutoError(error.message),
  });
  const autoSweepKey = useRef<string | null>(null);
  useEffect(() => {
    const auto = stats.data?.auto;
    if (!auto) return;
    const backlog = auto.awaitingAnalysis + auto.awaitingStackEval + auto.xAwaitingEval;
    const inFlight = auto.analysing + auto.evaluating + auto.xEvaluating;
    if (backlog === 0 || inFlight > 0 || autoMutation.isPending) return;
    const key = `${backlog}|${auto.filteredOut}|${auto.xFilteredOut}`;
    if (autoSweepKey.current === key) return;
    autoSweepKey.current = key;
    // Delayed + small batch on purpose: the sweep spawns real agent tasks
    // server-side, and firing a full batch in the same tick as the page's
    // initial load burst starved the board's own queries (they came back
    // 500 while the sweep held the action worker). Four at a time, five
    // seconds after the funnel counts settle; the next batch chains when
    // these drain to zero.
    const timer = window.setTimeout(() => autoMutation.mutate(4), 5000);
    return () => window.clearTimeout(timer);
    // autoMutation identity changes per render; the key ref is the guard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats.data?.auto]);

  const repoQueryStatus = useQuery({
    queryKey: ["repo-query-status"],
    queryFn: () => api.getRepoQueryStatus({}),
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "QUEUED" || s === "RUNNING" ? 10_000 : false;
    },
  });
  const prevRepoQueryStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    const s = repoQueryStatus.data?.status;
    if (!s) return;
    const prev = prevRepoQueryStatus.current;
    prevRepoQueryStatus.current = s;
    if ((prev === "QUEUED" || prev === "RUNNING") && (s === "DONE" || s === "FAILED")) {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
    }
  }, [repoQueryStatus.data?.status, queryClient]);

  const submitRepoMutation = useMutation({
    mutationFn: async (q: string) => await api.submitRepoQuery({ query: q }),
    onSuccess: (data) => {
      setRepoQueryError(null);
      setRepoQueryMessage(data.message);
      setRepoQuery("");
      setView("github");
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
      void queryClient.invalidateQueries({ queryKey: ["repo-query-status"] });
    },
    onError: (error) => {
      setRepoQueryMessage(null);
      setRepoQueryError(error.message);
    },
  });

  const submitRepoQuery = () => {
    const q = repoQuery.trim();
    if (!q) {
      setRepoQueryError("Paste a GitHub link, an owner/repo, or type a search topic first.");
      return;
    }
    setRepoQueryError(null);
    setRepoQueryMessage(null);
    submitRepoMutation.mutate(q);
  };

  // Fresh-scan state: polled every 10s while a scan is queued/running; when
  // it lands (DONE/FAILED) the board queries refresh themselves.
  const scanStatus = useQuery({
    queryKey: ["scan-status"],
    queryFn: () => api.getScanStatus({}),
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "QUEUED" || s === "RUNNING" ? 10_000 : false;
    },
  });

  // Unfiltered board rows, only for the total / shown / dismissed counts.
  // Also the swarm watchdog: it polls while any project is QUEUED with the
  // swarm, even one the current filters hide.
  const boardCounts = useQuery({
    queryKey: ["board-counts"],
    queryFn: () => api.getProjects({ includeDismissed: true }),
    refetchInterval: (q) =>
      q.state.data?.projects.some(
        (p) =>
          p.usefulStatus === "QUEUED" ||
          p.analysisStatus === "queued" ||
          p.analysisStatus === "running" ||
          p.spaceStatus === "queued" ||
          p.spaceBuildStatus === "queued" ||
          p.spaceBuildStatus === "building" ||
          p.museEvalStatus === "queued" ||
          p.integrateStatus === "queued" ||
          p.integrateStatus === "running",
      )
        ? 10_000
        : false,
  });

  const [scanError, setScanError] = useState<string | null>(null);
  const scanMutation = useMutation({
    mutationFn: async () => await api.requestFreshScan({}),
    onSuccess: (data) => {
      setScanError(null);
      queryClient.setQueryData(["scan-status"], data);
      void queryClient.invalidateQueries({ queryKey: ["scan-status"] });
    },
    onError: (error) => {
      setScanError(error.message);
    },
  });

  const prevScanStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    const s = scanStatus.data?.status;
    if (!s) return;
    const prev = prevScanStatus.current;
    prevScanStatus.current = s;
    if (
      (prev === "QUEUED" || prev === "RUNNING") &&
      (s === "DONE" || s === "FAILED")
    ) {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
    }
  }, [scanStatus.data?.status, queryClient]);

  // When the last in-flight job lands (in-flight count drops to zero) —
  // swarm run, git analysis, Space Potential evaluation, Space build, or
  // Muse stack evaluation — refresh the visible lists so its result shows
  // even if the card was filtered out of the polling list query.
  const prevQueuedCount = useRef<number | null>(null);
  useEffect(() => {
    const rows = boardCounts.data?.projects;
    if (!rows) return;
    const queued = rows.filter((p) => p.usefulStatus === "QUEUED").length;
    const analysing = rows.filter((p) => p.analysisStatus === "queued" || p.analysisStatus === "running").length;
    const evaluating = rows.filter((p) => p.spaceStatus === "queued").length;
    const building = rows.filter((p) => p.spaceBuildStatus === "queued" || p.spaceBuildStatus === "building").length;
    const museEvaluating = rows.filter((p) => p.museEvalStatus === "queued").length;
    const integrating = rows.filter((p) => p.integrateStatus === "queued" || p.integrateStatus === "running").length;
    const total = queued + analysing + evaluating + building + museEvaluating + integrating;
    const prev = prevQueuedCount.current;
    prevQueuedCount.current = total;
    if (prev !== null && prev > 0 && total === 0) {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["space-candidates"] });
      void queryClient.invalidateQueries({ queryKey: ["stack-wins"] });
      void queryClient.invalidateQueries({ queryKey: ["integrated"] });
    }
  }, [boardCounts.data, queryClient]);

  // --- X ideas ---
  const xStats = useQuery({
    queryKey: ["x-stats"],
    queryFn: () => api.getXStats({}),
  });
  const xIdeas = useQuery({
    queryKey: ["x-ideas", { query: xQuery, category: xCategory ?? "all", includeDismissed: xShowDismissed, winnersOnly: xWinnersOnly }],
    queryFn: () =>
      api.getXIdeas({
        query: xQuery.trim() === "" ? undefined : xQuery.trim(),
        category: xCategory ?? undefined,
        includeDismissed: xShowDismissed,
        winnersOnly: xWinnersOnly,
      }),
    // While a Muse stack evaluation, a Space build, a Board swarm run, or
    // an integration is in flight on a visible X idea, poll for the result.
    refetchInterval: (q) =>
      q.state.data?.ideas.some(
        (i) =>
          i.museEvalStatus === "queued" ||
          i.spaceBuildStatus === "queued" ||
          i.spaceBuildStatus === "building" ||
          i.boardStatus === "QUEUED" ||
          i.integrateStatus === "queued" ||
          i.integrateStatus === "running",
      )
        ? 10_000
        : false,
  });
  const xAll = useQuery({
    queryKey: ["x-board-counts"],
    queryFn: () => api.getXIdeas({ includeDismissed: true }),
    refetchInterval: (q) =>
      q.state.data?.ideas.some(
        (i) =>
          i.museEvalStatus === "queued" ||
          i.spaceBuildStatus === "queued" ||
          i.spaceBuildStatus === "building" ||
          i.boardStatus === "QUEUED" ||
          i.integrateStatus === "queued" ||
          i.integrateStatus === "running",
      )
        ? 10_000
        : false,
  });
  const xSearchStatus = useQuery({
    queryKey: ["x-search-status"],
    queryFn: () => api.getXSearchStatus({}),
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "QUEUED" || s === "RUNNING" ? 10_000 : false;
    },
  });
  const xFlagMutation = useMutation({
    mutationFn: async (args: { id: number; flag: XIdea["flag"] }) => await api.setXIdeaFlag(args),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["x-ideas"] });
      void queryClient.invalidateQueries({ queryKey: ["x-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["x-board-counts"] });
    },
  });
  const xMuseMutation = useMutation({
    mutationFn: async (ideaId: number) => await api.queueXMuseEval({ ideaId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["x-ideas"] });
      void queryClient.invalidateQueries({ queryKey: ["x-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["x-board-counts"] });
    },
    onError: (error) => setXSearchError(error.message),
  });
  const xBuildMutation = useMutation({
    mutationFn: async (ideaId: number) => await api.queueXSpaceBuild({ ideaId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["x-ideas"] });
      void queryClient.invalidateQueries({ queryKey: ["x-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["x-board-counts"] });
    },
    onError: (error) => setXSearchError(error.message),
  });
  const xBoardMutation = useMutation({
    mutationFn: async (id: number) => await api.queueXBoard({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["x-ideas"] });
      void queryClient.invalidateQueries({ queryKey: ["x-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["x-board-counts"] });
    },
    onError: (error) => setXSearchError(error.message),
  });
  const xIntegrateMutation = useMutation({
    mutationFn: async (args: { ideaId: number; mode: IntegrateMode }) => await api.queueXIntegrate(args),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["x-ideas"] });
      void queryClient.invalidateQueries({ queryKey: ["x-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["x-board-counts"] });
    },
    onError: (error) => setXSearchError(error.message),
  });
  // When the last in-flight X lane job lands (count drops to zero), refresh
  // the X lists so its result shows even if the card was filtered out.
  const prevXQueuedCount = useRef<number | null>(null);
  useEffect(() => {
    const rows = xAll.data?.ideas;
    if (!rows) return;
    const total = rows.filter(
      (i) =>
        i.museEvalStatus === "queued" ||
        i.spaceBuildStatus === "queued" ||
        i.spaceBuildStatus === "building" ||
        i.boardStatus === "QUEUED" ||
        i.integrateStatus === "queued" ||
        i.integrateStatus === "running",
    ).length;
    const prev = prevXQueuedCount.current;
    prevXQueuedCount.current = total;
    if (prev !== null && prev > 0 && total === 0) {
      void queryClient.invalidateQueries({ queryKey: ["x-ideas"] });
      void queryClient.invalidateQueries({ queryKey: ["x-stats"] });
      // The auto-analyse funnel counts live in scan-stats — refresh them
      // too so the pipeline driver sees the X backlog drain.
      void queryClient.invalidateQueries({ queryKey: ["scan-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["board-counts"] });
    }
  }, [xAll.data, queryClient]);
  const [xSearchError, setXSearchError] = useState<string | null>(null);
  const xSearchMutation = useMutation({
    mutationFn: async () => await api.requestXSearch({ query: xTopic.trim() === "" ? undefined : xTopic.trim() }),
    onSuccess: (data) => {
      setXSearchError(null);
      queryClient.setQueryData(["x-search-status"], data);
      void queryClient.invalidateQueries({ queryKey: ["x-search-status"] });
    },
    onError: (error) => setXSearchError(error.message),
  });
  const prevXStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    const s = xSearchStatus.data?.status;
    if (!s) return;
    const prev = prevXStatus.current;
    prevXStatus.current = s;
    if ((prev === "QUEUED" || prev === "RUNNING") && (s === "DONE" || s === "FAILED")) {
      void queryClient.invalidateQueries({ queryKey: ["x-ideas"] });
      void queryClient.invalidateQueries({ queryKey: ["x-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["x-board-counts"] });
    }
  }, [xSearchStatus.data?.status, queryClient]);

  const xSearch = xSearchStatus.data;
  const xSearching =
    xSearch?.status === "QUEUED" || xSearch?.status === "RUNNING" || xSearchMutation.isPending;
  const xAllRows = xAll.data?.ideas ?? [];
  const xDismissedCount = xAllRows.filter((i) => i.flag === "dismissed").length;
  const xTotalCount = xStats.data?.totalIdeas ?? xAllRows.length;
  const xVisibleCount = xTotalCount - xDismissedCount;
  const xBoardEmpty = xStats.data !== undefined && xStats.data.totalIdeas === 0;
  const xList = xIdeas.data?.ideas ?? [];

  const scan = scanStatus.data;
  const scanning =
    scan?.status === "QUEUED" ||
    scan?.status === "RUNNING" ||
    scanMutation.isPending;
  const allRows = boardCounts.data?.projects ?? [];
  const dismissedCount = allRows.filter((p) => p.flag === "dismissed").length;
  const totalCount = stats.data?.totalProjects ?? allRows.length;
  const visibleCount = totalCount - dismissedCount;

  const boardEmpty = stats.data !== undefined && stats.data.totalProjects === 0;
  const list = projects.data?.projects ?? [];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      <main className="mx-auto w-full max-w-4xl px-4 pb-10">
        {/* Header */}
        <header className="pt-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="font-mono text-3xl font-bold tracking-[0.08em] text-[var(--text)]">
              GIT <span className="text-[var(--accent)]">SEARCH</span>
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-expanded={sendOpen}
                aria-label={sendOpen ? "Close the Send to Muse panel" : "Open the Send to Muse panel — send a set from this board to Muse or Joe"}
                onClick={() => setSendOpen((open) => !open)}
                className={`border px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] ${
                  sendOpen
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--accent)] bg-[var(--accent)] text-black hover:opacity-85"
                }`}
                style={{ borderRadius: "var(--radius)" }}
              >
                ⤴ Send to Muse
              </button>
              <button
                type="button"
                aria-expanded={replicateOpen}
                aria-label={replicateOpen ? "Close the Replicate panel" : "Open the Replicate panel"}
                onClick={() => setReplicateOpen((open) => !open)}
                className={`border px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] ${
                  replicateOpen
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
                }`}
                style={{ borderRadius: "var(--radius)" }}
              >
                ⧉ Replicate
              </button>
            </div>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--dim)]">
            Two sources for what to build next: the daily GitHub scan —
            every project checked against the five criteria (updated ≤7 days
            · README + license read · real open source · recent issues
            scanned · one-command Docker deploys first) — and X Search,
            which mines X posts for tools and repos people are actually
            talking about. Every find now auto-runs the full analysis chain
            and this board defaults to the winners that help our stack.
          </p>

          {sendOpen && (
            <SendToMusePanel
              counts={
                stats.data
                  ? {
                      shortlist: stats.data.shortlisted,
                      spaceCandidates: stats.data.spaceCandidates + stats.data.spaceIdeas,
                      stackWins: stats.data.muse.stackWins,
                      all: stats.data.totalProjects,
                    }
                  : null
              }
            />
          )}

          {replicateOpen && <ReplicatePanel />}

          {/* Query intake — paste a link, owner/repo, or a topic */}
          <div
            className="mt-5 border border-[var(--accent-dim)] bg-[var(--surface)] p-4"
            style={{ borderRadius: "var(--radius)" }}
          >
            <label htmlFor="repo-query" className="font-mono text-[11px] font-medium tracking-[0.14em] text-[var(--faint)] uppercase">
              Add a repo or search a topic
            </label>
            <form
              className="mt-2 flex flex-wrap items-center gap-2"
              onSubmit={(e) => { e.preventDefault(); submitRepoQuery(); }}
            >
              <input
                id="repo-query"
                {...FIELDS.submitRepoQuery.query}
                type="text"
                value={repoQuery}
                onChange={(e) => setRepoQuery(e.target.value)}
                placeholder="Paste a GitHub link, an owner/repo, or a search topic"
                aria-label="Paste a GitHub link, an owner/repo, or a search topic"
                className="min-w-0 flex-1 border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2.5 font-mono text-sm text-[var(--text)] placeholder:text-[var(--faint)] focus:border-[var(--accent)] focus:outline-none"
                style={{ borderRadius: "var(--radius)" }}
              />
              <button
                type="submit"
                disabled={submitRepoMutation.isPending}
                aria-label="Submit repo query for git analysis"
                className="border border-[var(--accent)] bg-[var(--accent)] px-4 py-2.5 font-mono text-sm font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60"
                style={{ borderRadius: "var(--radius)" }}
              >
                {submitRepoMutation.isPending ? "Adding…" : "🔍 Analyse"}
              </button>
            </form>
            <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
              A link or owner/repo lands on the board and auto-runs the full chain: a measured git analysis (SEND / HOLD / SKIP / NOT FOUND), then — for anything that passes — the Muse stack eval that decides if it's a winner. A topic searches GitHub and adds the top matches, each analysed the same way.
            </p>
            {repoQueryMessage && (
              <p className="mt-2 font-mono text-xs text-[var(--green)]" role="status">{repoQueryMessage}</p>
            )}
            {repoQueryStatus.data && (repoQueryStatus.data.status === "QUEUED" || repoQueryStatus.data.status === "RUNNING") && (
              <p className="mt-2 font-mono text-xs text-[var(--accent)]" role="status">
                Searching GitHub for “{repoQueryStatus.data.query}”… top matches will appear below with their analysis.
              </p>
            )}
            {repoQueryStatus.data?.status === "DONE" && repoQueryStatus.data.query && (
              <p className="mt-2 font-mono text-xs text-[var(--green)]" role="status">
                Topic search finished for “{repoQueryStatus.data.query}” — {repoQueryStatus.data.inserted ?? 0} added{repoQueryStatus.data.skipped ? ` · ${repoQueryStatus.data.skipped} already on the board` : ""}.
              </p>
            )}
            {repoQueryStatus.data?.status === "FAILED" && (
              <p className="mt-2 font-mono text-xs text-[var(--red)]" role="alert">
                Topic search failed — {repoQueryStatus.data.error || "the search didn't report a reason."}
              </p>
            )}
            {repoQueryError && (
              <p className="mt-2 font-mono text-xs text-[var(--red)]" role="alert">{repoQueryError}</p>
            )}
          </div>

          {/* View tabs */}
          <div className="mt-5 flex gap-2" role="tablist" aria-label="Choose idea source">
            <button
              type="button"
              role="tab"
              aria-selected={view === "github"}
              onClick={() => setView("github")}
              className={`border px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] ${
                view === "github"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-black"
                  : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
              }`}
              style={{ borderRadius: "var(--radius)" }}
            >
              ⌥ GitHub Board{stats.data ? ` (${stats.data.totalProjects})` : ""}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "x"}
              onClick={() => setView("x")}
              className={`border px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] ${
                view === "x"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-black"
                  : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
              }`}
              style={{ borderRadius: "var(--radius)" }}
            >
              𝕏 X Ideas{xStats.data ? ` (${xStats.data.totalIdeas})` : ""}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "space"}
              onClick={() => setView("space")}
              className={`border px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] ${
                view === "space"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-black"
                  : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
              }`}
              style={{ borderRadius: "var(--radius)" }}
            >
              🚀 Space Candidates{stats.data ? ` (${stats.data.spaceCandidates + stats.data.spaceIdeas})` : ""}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "stack"}
              onClick={() => setView("stack")}
              className={`border px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] ${
                view === "stack"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-black"
                  : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
              }`}
              style={{ borderRadius: "var(--radius)" }}
            >
              ⤴ Stack Wins{stats.data ? ` (${stats.data.muse.stackWins})` : ""}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "integrated"}
              onClick={() => setView("integrated")}
              className={`border px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] ${
                view === "integrated"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-black"
                  : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
              }`}
              style={{ borderRadius: "var(--radius)" }}
            >
              🧩 Integrated{stats.data || xStats.data ? ` (${(stats.data?.integrated ?? 0) + (xStats.data?.integrated ?? 0)})` : ""}
            </button>
          </div>

          {(view === "github" || view === "x") && (
            <AutoAnalysePanel
              auto={stats.data?.auto}
              running={autoMutation.isPending}
              error={autoError}
              onRun={() => autoMutation.mutate(12)}
            />
          )}

          {view === "github" && (
          <>
          {/* Scan Now */}
          <div
            className="mt-5 border border-[var(--border)] bg-[var(--surface)] p-4"
            style={{ borderRadius: "var(--radius)" }}
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <button
                type="button"
                disabled={scanning}
                onClick={() => scanMutation.mutate()}
                aria-label="Run a fresh GitHub scan now"
                className="border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60"
                style={{ borderRadius: "var(--radius)" }}
              >
                {scanning ? "Scanning GitHub…" : "↻ Scan Now"}
              </button>
              <div className="font-mono text-xs leading-relaxed text-[var(--dim)]">
                <p>
                  Last scan:{" "}
                  <span className="font-bold text-[var(--text)]">
                    {scan?.lastReportedDate ??
                      stats.data?.lastReportedDate ??
                      "—"}
                  </span>
                </p>
                <p>
                  {totalCount} projects on the board ·{" "}
                  {winnersOnly && stats.data && !projects.isError
                    ? `${stats.data.auto.winners} winners shown · ${stats.data.auto.filteredOut} filtered out · `
                    : `${visibleCount} shown · `}
                  {dismissedCount} dismissed
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
              Updates daily around 9:54 AM ET, or tap Scan Now anytime.
            </p>
            {scanning && (
              <p
                className="mt-2 font-mono text-xs text-[var(--accent)]"
                role="status"
              >
                {scan?.status === "RUNNING"
                  ? "Scanning GitHub… this takes a few minutes. The board refreshes itself when the scan lands."
                  : "Scan queued — the scanner is picking it up."}
              </p>
            )}
            {!scanning && scan?.status === "DONE" && (
              <p
                className="mt-2 font-mono text-xs text-[var(--green)]"
                role="status"
              >
                {scan.inserted !== null && scan.inserted > 0
                  ? `Scan finished — ${scan.inserted} new project${scan.inserted === 1 ? "" : "s"} added${
                      scan.skipped !== null && scan.skipped > 0
                        ? ` · ${scan.skipped} already on the board`
                        : ""
                    }.`
                  : "Scan finished — no new projects passed the criteria."}
              </p>
            )}
            {!scanning && scan?.status === "FAILED" && (
              <p
                className="mt-2 font-mono text-xs text-[var(--red)]"
                role="alert"
              >
                Last scan failed —{" "}
                {scan.error || "the scanner didn't report a reason."}
              </p>
            )}
            {scanError && (
              <p
                className="mt-2 font-mono text-xs text-[var(--red)]"
                role="alert"
              >
                Couldn't start the scan — {scanError}
              </p>
            )}
          </div>

          {stats.data && <StatsStrip stats={stats.data} />}
          {stats.isPending && (
            <p className="mt-5 font-mono text-xs text-[var(--faint)]">
              Loading scan stats…
            </p>
          )}
          </>
          )}

          {view === "x" && (
          <>
          {/* Search X */}
          <div
            className="mt-5 border border-[var(--border)] bg-[var(--surface)] p-4"
            style={{ borderRadius: "var(--radius)" }}
          >
            <label htmlFor="x-topic" className="font-mono text-[11px] font-medium tracking-[0.14em] text-[var(--faint)] uppercase">
              Search X for ideas — topic (optional)
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                id="x-topic"
                {...FIELDS.requestXSearch.query}
                type="text"
                value={xTopic}
                onChange={(e) => setXTopic(e.target.value)}
                placeholder="e.g. open-source AI agents, self-hosted bots…"
                className="min-w-0 flex-1 border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 font-mono text-sm text-[var(--text)] placeholder:text-[var(--faint)] focus:border-[var(--accent)] focus:outline-none"
                style={{ borderRadius: "var(--radius)" }}
              />
              <button
                type="button"
                disabled={xSearching}
                onClick={() => xSearchMutation.mutate()}
                aria-label="Search X for Git Search ideas now"
                className="border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 font-mono text-sm font-bold tracking-[0.06em] text-black transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60"
                style={{ borderRadius: "var(--radius)" }}
              >
                {xSearching ? "Searching X…" : "𝕏 Search X"}
              </button>
            </div>
            <div className="mt-3 font-mono text-xs leading-relaxed text-[var(--dim)]">
              <p>
                Last X search:{" "}
                <span className="font-bold text-[var(--text)]">
                  {xSearch?.lastReportedDate ?? xStats.data?.lastReportedDate ?? "—"}
                </span>
                {xSearch?.query ? ` · topic: “${xSearch.query}”` : ""}
              </p>
              <p>
                {xTotalCount} ideas found · {xVisibleCount} shown · {xDismissedCount} dismissed
              </p>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
              Search runs through Grok (x_search) on your Grok plan, then every post is
              verified by reading the original via FxTwitter — text, author and counts
              come from that read, never from the search summary alone. Leave the topic
              blank to sweep all five categories from the last 7 days.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">
              Every idea card carries the same moves as the GitHub board:
              <span className="text-[var(--text)]"> ⤴ SEND TO MUSE</span> (stack evaluation of the idea),
              <span className="text-[var(--text)]"> 🧩 INTEGRATE INTO STACK</span> (actually take / steal / build it in — steal note, banked rules, or a drafted skill),
              <span className="text-[var(--text)]"> 🏗️ CREATE A SPACE</span> (one tap approves building a Space from it), and
              <span className="text-[var(--text)]"> ⚡ SEND TO BOARD</span> (the Board swarm's three-lens review).
            </p>
            {xSearching && (
              <p className="mt-2 font-mono text-xs text-[var(--accent)]" role="status">
                {xSearch?.status === "RUNNING"
                  ? "Searching X… this takes a few minutes. The ideas refresh themselves when the search lands."
                  : "X search queued — the searcher is picking it up."}
              </p>
            )}
            {!xSearching && xSearch?.status === "DONE" && (
              <p className="mt-2 font-mono text-xs text-[var(--green)]" role="status">
                {xSearch.inserted !== null && xSearch.inserted > 0
                  ? `X search finished — ${xSearch.inserted} new idea${xSearch.inserted === 1 ? "" : "s"} added${
                      xSearch.skipped !== null && xSearch.skipped > 0
                        ? ` · ${xSearch.skipped} already on the board`
                        : ""
                    }.`
                  : "X search finished — no new verified ideas passed."}
              </p>
            )}
            {!xSearching && xSearch?.status === "FAILED" && (
              <p className="mt-2 font-mono text-xs text-[var(--red)]" role="alert">
                Last X search failed — {xSearch.error || "the searcher didn't report a reason."}
              </p>
            )}
            {xSearchError && (
              <p className="mt-2 font-mono text-xs text-[var(--red)]" role="alert">
                Couldn't start the X search — {xSearchError}
              </p>
            )}
          </div>

          {xStats.data && <XStatsStrip stats={xStats.data} />}
          {xStats.isPending && (
            <p className="mt-5 font-mono text-xs text-[var(--faint)]">Loading X idea stats…</p>
          )}
          </>
          )}

          {view === "space" && (
          <div
            className="mt-5 border border-[var(--border)] bg-[var(--surface)] p-4"
            style={{ borderRadius: "var(--radius)" }}
          >
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--dim)]">
              Repos whose Space Potential evaluation scored them a 🚀 SPACE
              CANDIDATE (75–100) or 💡 SPACE IDEA (55–74): projects that could
              become a Space that runs itself, plugs into what we already own,
              and makes money — scored on autonomous action fit, leverage of
              house resources, income path, and buildability. Sorted by score.
              The primary action here is 🏗️ TURN INTO SPACE — one tap approves
              that build.
            </p>
            <dl
              className="mt-4 grid grid-cols-3 gap-px border border-[var(--border)] bg-[var(--border)]"
              style={{ borderRadius: "var(--radius)" }}
              aria-label="Space Potential summary"
            >
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">🚀 Candidates</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{stats.data ? stats.data.spaceCandidates : "—"}</dd>
              </div>
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">💡 Ideas</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{stats.data ? stats.data.spaceIdeas : "—"}</dd>
              </div>
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">Highest score</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{stats.data?.highestSpaceScore ?? "—"}</dd>
              </div>
            </dl>
          </div>
          )}

          {view === "stack" && (
          <div
            className="mt-5 border border-[var(--border)] bg-[var(--surface)] p-4"
            style={{ borderRadius: "var(--radius)" }}
          >
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--dim)]">
              Repos Muse's stack evaluation marked a win for our stack:
              <span className="text-[var(--text)]"> ADOPT</span> (install/use as-is),
              <span className="text-[var(--text)]"> TAKE-IDEAS</span> (bank the named rules, don't install),
              <span className="text-[var(--text)]"> BUILD SKILL</span> (distil into a new custom skill) or
              <span className="text-[var(--text)]"> EXTEND SKILL</span> (patch one named skill). Every verdict
              carries its overlap map against our custom skills, connectors and banked rules — the verdict is
              your approval-gate input only; nothing installs or spends from this lane.
            </p>
            <dl
              className="mt-4 grid grid-cols-2 gap-px border border-[var(--border)] bg-[var(--border)] sm:grid-cols-5"
              style={{ borderRadius: "var(--radius)" }}
              aria-label="Send to Muse summary"
            >
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">⤴ Evaluated</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{stats.data ? stats.data.muse.evaluated : "—"}</dd>
              </div>
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">ADOPT</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{stats.data ? stats.data.muse.adopt : "—"}</dd>
              </div>
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">TAKE-IDEAS</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{stats.data ? stats.data.muse.takeIdeas : "—"}</dd>
              </div>
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">BUILD SKILL</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{stats.data ? stats.data.muse.buildSkill : "—"}</dd>
              </div>
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">EXTEND SKILL</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{stats.data ? stats.data.muse.extendSkill : "—"}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
              Next step on any win: tap <span className="text-[var(--text)]">🧩 INTEGRATE INTO STACK</span> on its card — pick Steal, Take-Ideas, Build Skill, Extend Skill or Adopt and Muse does that integration for real (steal note, banked rules, or a drafted skill).
            </p>
          </div>
          )}

          {view === "integrated" && (
          <div
            className="mt-5 border border-[var(--border)] bg-[var(--surface)] p-4"
            style={{ borderRadius: "var(--radius)" }}
          >
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--dim)]">
              Everything actually integrated into the stack from this board — not just judged. Each card shows how it was integrated
              (<span className="text-[var(--text)]"> 🥷 steal</span> patterns into a steal note,
              <span className="text-[var(--text)]"> 💡 take-ideas</span> rules banked into AGENTS.md / standards,
              <span className="text-[var(--text)]"> 🛠️ build-skill</span> a drafted custom skill,
              <span className="text-[var(--text)]"> 🧩 extend-skill</span> a patched skill, or
              <span className="text-[var(--text)]"> ✅ adopt</span> an adoption brief) and the artifacts that landed. X ideas integrated the same way count here too — find them on the X Ideas board with their ✅ INTEGRATED badge.
            </p>
            <dl
              className="mt-4 grid grid-cols-3 gap-px border border-[var(--border)] bg-[var(--border)]"
              style={{ borderRadius: "var(--radius)" }}
              aria-label="Integrated summary"
            >
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">🧩 Projects integrated</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{stats.data ? stats.data.integrated : "—"}</dd>
              </div>
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">🧩 X ideas integrated</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{xStats.data ? xStats.data.integrated : "—"}</dd>
              </div>
              <div className="bg-[var(--surface-alt)] px-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[var(--faint)] uppercase">Integrating now</dt>
                <dd className="mt-0.5 font-mono text-lg font-bold text-[var(--text)]">{(stats.data?.integrating ?? 0) + (xStats.data?.integrating ?? 0)}</dd>
              </div>
            </dl>
          </div>
          )}
        </header>

        {view === "github" && (
        <>
        {/* Controls */}
        <section aria-label="Search and filter" className="mt-6">
          <label htmlFor="project-search" className="sr-only">
            Search projects
          </label>
          <input
            id="project-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search repo, description, why…"
            className="w-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm text-[var(--text)] placeholder:text-[var(--faint)] focus:border-[var(--accent)] focus:outline-none"
            style={{ borderRadius: "var(--radius)" }}
          />

          <div
            className="mt-3 flex flex-wrap gap-2"
            role="group"
            aria-label="Filter by category"
          >
            <button
              type="button"
              aria-pressed={category === null}
              onClick={() => setCategory(null)}
              className={`border px-3 py-1.5 font-mono text-xs ${
                category === null
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
              }`}
              style={{ borderRadius: "var(--radius)" }}
            >
              All
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(category === c ? null : c)}
                className={`border px-3 py-1.5 font-mono text-xs ${
                  category === c
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
                }`}
                style={{ borderRadius: "var(--radius)" }}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
            <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 font-mono text-xs text-[var(--dim)]">
              <input
                type="checkbox"
                checked={showDismissed}
                onChange={(e) => setShowDismissed(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Show dismissed
            </label>
            <div className="inline-flex items-center gap-2" role="group" aria-label="Board view mode">
              <button
                type="button"
                aria-pressed={winnersOnly}
                onClick={() => setWinnersOnly(true)}
                className={`border px-3 py-1.5 font-mono text-xs font-bold ${winnersOnly ? "border-[var(--green)] bg-[var(--green)] text-black" : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"}`}
                style={{ borderRadius: "var(--radius)" }}
              >
                🏆 Winners only{stats.data ? ` (${stats.data.auto.winners})` : ""}
              </button>
              <button
                type="button"
                aria-pressed={!winnersOnly}
                onClick={() => setWinnersOnly(false)}
                className={`border px-3 py-1.5 font-mono text-xs font-bold ${!winnersOnly ? "border-[var(--accent)] bg-[var(--accent)] text-black" : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"}`}
                style={{ borderRadius: "var(--radius)" }}
              >
                Show everything{stats.data ? ` (${stats.data.totalProjects})` : ""}
              </button>
            </div>
            {winnersOnly && stats.data && stats.data.auto.filteredOut > 0 && (
              <span className="font-mono text-xs text-[var(--faint)]">
                {stats.data.auto.filteredOut} decided non-winner{stats.data.auto.filteredOut === 1 ? "" : "s"} hidden
              </span>
            )}
          </div>
        </section>

        {/* List */}
        <section aria-label="Scanned projects" className="mt-5">
          {boardEmpty ? (
            <div
              className="border border-dashed border-[var(--border)] px-4 py-12 text-center"
              style={{ borderRadius: "var(--radius)" }}
            >
              <p className="font-mono text-sm text-[var(--dim)]">
                No projects yet — paste a GitHub link or topic in the query box at the top, tap Scan Now above for a fresh scan, or wait
                for the daily scan around 9:54 AM ET.
              </p>
            </div>
          ) : projects.isPending ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--faint)]">
              Loading projects…
            </p>
          ) : projects.isError ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--red)]">
              Couldn't load projects. Pull down or reopen to retry.
            </p>
          ) : list.length === 0 ? (
            <div
              className="border border-dashed border-[var(--border)] px-4 py-10 text-center"
              style={{ borderRadius: "var(--radius)" }}
            >
              {winnersOnly && !query && !category ? (
                <>
                  <p className="font-mono text-sm text-[var(--dim)]">
                    {stats.data && stats.data.auto.winners > 0
                      ? "No winners match right now — the winners are on the ⤴ Stack Wins tab, or clear “Show dismissed” filters."
                      : "No winners yet — the pipeline is still working through the board."}
                  </p>
                  <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[var(--faint)]">
                    {stats.data
                      ? `${stats.data.auto.awaitingAnalysis + stats.data.auto.analysing + stats.data.auto.awaitingStackEval + stats.data.auto.evaluating} projects still in the pipeline · ${stats.data.auto.filteredOut} analysed and filtered out as not stack wins. Winners appear here on their own as verdicts land — or tap “Show everything” above to see the full board.`
                      : "Winners appear here on their own as verdicts land — or tap “Show everything” above to see the full board."}
                  </p>
                </>
              ) : (
                <p className="font-mono text-sm text-[var(--dim)]">
                  Nothing matches this search
                  {category ? ` in ${category}` : ""}. Clear the filters to see
                  the whole board.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {list.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  flagPending={flagMutation.isPending}
                  usefulPending={usefulMutation.isPending}
                  analysisPending={analysisMutation.isPending}
                  spacePending={spaceMutation.isPending}
                  buildPending={buildMutation.isPending}
                  musePending={museMutation.isPending}
                  integratePending={integrateMutation.isPending}
                  onFlag={(id, flag) => flagMutation.mutate({ id, flag })}
                  onQueueUseful={(id) => usefulMutation.mutate(id)}
                  onAnalyse={(id) => analysisMutation.mutate(id)}
                  onQueueSpace={(id) => spaceMutation.mutate(id)}
                  onQueueBuild={(id) => buildMutation.mutate(id)}
                  onQueueMuse={(id) => museMutation.mutate(id)}
                  onQueueIntegrate={(id, mode) => integrateMutation.mutate({ projectId: id, mode })}
                />
              ))}
            </div>
          )}
        </section>
        </>
        )}

        {view === "space" && (
        <section aria-label="Space candidates" className="mt-6">
          {spaceCandidates.isPending ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--faint)]">
              Loading Space candidates…
            </p>
          ) : spaceCandidates.isError ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--red)]">
              Couldn't load Space candidates. Pull down or reopen to retry.
            </p>
          ) : (spaceCandidates.data?.projects ?? []).length === 0 ? (
            <div
              className="border border-dashed border-[var(--border)] px-4 py-12 text-center"
              style={{ borderRadius: "var(--radius)" }}
            >
              <p className="font-mono text-sm text-[var(--dim)]">
                No Space candidates yet — run ✦ SPACE POTENTIAL on a project
              </p>
              <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[var(--faint)]">
                Every project on the GitHub Board has a ✦ SPACE POTENTIAL button
                on its card. The evaluation scores the repo 0–100 on autonomous
                action fit, leverage of house resources, income path, and Space
                buildability — projects scoring 75+ land here as SPACE
                CANDIDATEs and 55–74 as SPACE IDEAs, ready for 🏗️ TURN INTO SPACE.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {(spaceCandidates.data?.projects ?? []).map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  flagPending={flagMutation.isPending}
                  usefulPending={usefulMutation.isPending}
                  analysisPending={analysisMutation.isPending}
                  spacePending={spaceMutation.isPending}
                  buildPending={buildMutation.isPending}
                  musePending={museMutation.isPending}
                  integratePending={integrateMutation.isPending}
                  onFlag={(id, flag) => flagMutation.mutate({ id, flag })}
                  onQueueUseful={(id) => usefulMutation.mutate(id)}
                  onAnalyse={(id) => analysisMutation.mutate(id)}
                  onQueueSpace={(id) => spaceMutation.mutate(id)}
                  onQueueBuild={(id) => buildMutation.mutate(id)}
                  onQueueMuse={(id) => museMutation.mutate(id)}
                  onQueueIntegrate={(id, mode) => integrateMutation.mutate({ projectId: id, mode })}
                />
              ))}
            </div>
          )}
        </section>
        )}

        {view === "stack" && (
        <section aria-label="Stack wins" className="mt-6">
          {stackWins.isPending ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--faint)]">
              Loading Stack Wins…
            </p>
          ) : stackWins.isError ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--red)]">
              Couldn't load Stack Wins. Pull down or reopen to retry.
            </p>
          ) : (stackWins.data?.projects ?? []).length === 0 ? (
            <div
              className="border border-dashed border-[var(--border)] px-4 py-12 text-center"
              style={{ borderRadius: "var(--radius)" }}
            >
              <p className="font-mono text-sm text-[var(--dim)]">
                No Stack Wins yet — evaluations now run automatically on every find
              </p>
              <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[var(--faint)]">
                Each project auto-runs its git analysis, and anything that passes gets a
                Muse stack evaluation — the repo measured, mapped against our custom skills,
                connectors and banked rules, one verdict. Projects marked ADOPT, TAKE-IDEAS,
                BUILD SKILL or EXTEND SKILL land here, newest first. You can still tap
                ⤴ SEND TO MUSE on any card to re-evaluate it yourself.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {(stackWins.data?.projects ?? []).map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  flagPending={flagMutation.isPending}
                  usefulPending={usefulMutation.isPending}
                  analysisPending={analysisMutation.isPending}
                  spacePending={spaceMutation.isPending}
                  buildPending={buildMutation.isPending}
                  musePending={museMutation.isPending}
                  integratePending={integrateMutation.isPending}
                  onFlag={(id, flag) => flagMutation.mutate({ id, flag })}
                  onQueueUseful={(id) => usefulMutation.mutate(id)}
                  onAnalyse={(id) => analysisMutation.mutate(id)}
                  onQueueSpace={(id) => spaceMutation.mutate(id)}
                  onQueueBuild={(id) => buildMutation.mutate(id)}
                  onQueueMuse={(id) => museMutation.mutate(id)}
                  onQueueIntegrate={(id, mode) => integrateMutation.mutate({ projectId: id, mode })}
                />
              ))}
            </div>
          )}
        </section>
        )}

        {view === "x" && (
        <>
        {/* X Controls */}
        <section aria-label="Search and filter X ideas" className="mt-6">
          <label htmlFor="x-idea-search" className="sr-only">Search X ideas</label>
          <input
            id="x-idea-search"
            type="search"
            value={xQuery}
            onChange={(e) => setXQuery(e.target.value)}
            placeholder="Search post, idea, author, repo mentioned…"
            className="w-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-sm text-[var(--text)] placeholder:text-[var(--faint)] focus:border-[var(--accent)] focus:outline-none"
            style={{ borderRadius: "var(--radius)" }}
          />
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter X ideas by category">
            <button
              type="button"
              aria-pressed={xCategory === null}
              onClick={() => setXCategory(null)}
              className={`border px-3 py-1.5 font-mono text-xs ${xCategory === null ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"}`}
              style={{ borderRadius: "var(--radius)" }}
            >
              All
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={xCategory === c}
                onClick={() => setXCategory(xCategory === c ? null : c)}
                className={`border px-3 py-1.5 font-mono text-xs ${xCategory === c ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"}`}
                style={{ borderRadius: "var(--radius)" }}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
            <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 font-mono text-xs text-[var(--dim)]">
              <input
                type="checkbox"
                checked={xShowDismissed}
                onChange={(e) => setXShowDismissed(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Show dismissed
            </label>
            <div className="inline-flex items-center gap-2" role="group" aria-label="X ideas view mode">
              <button
                type="button"
                aria-pressed={xWinnersOnly}
                onClick={() => setXWinnersOnly(true)}
                className={`border px-3 py-1.5 font-mono text-xs font-bold ${xWinnersOnly ? "border-[var(--green)] bg-[var(--green)] text-black" : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"}`}
                style={{ borderRadius: "var(--radius)" }}
              >
                🏆 Winners only{xStats.data ? ` (${xStats.data.museStackWins})` : ""}
              </button>
              <button
                type="button"
                aria-pressed={!xWinnersOnly}
                onClick={() => setXWinnersOnly(false)}
                className={`border px-3 py-1.5 font-mono text-xs font-bold ${!xWinnersOnly ? "border-[var(--accent)] bg-[var(--accent)] text-black" : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"}`}
                style={{ borderRadius: "var(--radius)" }}
              >
                Show everything{xStats.data ? ` (${xStats.data.totalIdeas})` : ""}
              </button>
            </div>
            {xWinnersOnly && stats.data && stats.data.auto.xFilteredOut > 0 && (
              <span className="font-mono text-xs text-[var(--faint)]">
                {stats.data.auto.xFilteredOut} evaluated non-winner{stats.data.auto.xFilteredOut === 1 ? "" : "s"} hidden
              </span>
            )}
          </div>
        </section>

        {/* X List */}
        <section aria-label="X ideas" className="mt-5">
          {xBoardEmpty ? (
            <div
              className="border border-dashed border-[var(--border)] px-4 py-12 text-center"
              style={{ borderRadius: "var(--radius)" }}
            >
              <p className="font-mono text-sm text-[var(--dim)]">
                No X ideas yet — tap Search X above to mine X for tools and repos
                worth a GitHub look. It needs Grok logged in on your side; if it
                isn't, the search will say so plainly instead of guessing.
              </p>
            </div>
          ) : xIdeas.isPending ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--faint)]">Loading X ideas…</p>
          ) : xIdeas.isError ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--red)]">
              Couldn't load X ideas. Pull down or reopen to retry.
            </p>
          ) : xList.length === 0 ? (
            <div
              className="border border-dashed border-[var(--border)] px-4 py-10 text-center"
              style={{ borderRadius: "var(--radius)" }}
            >
              {xWinnersOnly && !xQuery && !xCategory ? (
                <>
                  <p className="font-mono text-sm text-[var(--dim)]">
                    No winning X ideas yet — new ideas get their stack evaluation automatically.
                  </p>
                  <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[var(--faint)]">
                    Winners (ADOPT · TAKE-IDEAS · BUILD SKILL · EXTEND SKILL) appear here as their evaluations land — or tap “Show everything” above to see every idea.
                  </p>
                </>
              ) : (
                <p className="font-mono text-sm text-[var(--dim)]">
                  Nothing matches this search{xCategory ? ` in ${xCategory}` : ""}. Clear the filters to see all X ideas.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {xList.map((idea) => (
                <XIdeaCard
                  key={idea.id}
                  idea={idea}
                  flagPending={xFlagMutation.isPending}
                  musePending={xMuseMutation.isPending}
                  buildPending={xBuildMutation.isPending}
                  boardPending={xBoardMutation.isPending}
                  integratePending={xIntegrateMutation.isPending}
                  onFlag={(id, flag) => xFlagMutation.mutate({ id, flag })}
                  onQueueMuse={(id) => xMuseMutation.mutate(id)}
                  onQueueBuild={(id) => xBuildMutation.mutate(id)}
                  onQueueBoard={(id) => xBoardMutation.mutate(id)}
                  onQueueIntegrate={(id, mode) => xIntegrateMutation.mutate({ ideaId: id, mode })}
                />
              ))}
            </div>
          )}
        </section>
        </>
        )}

        {view === "integrated" && (
        <section aria-label="Integrated into the stack" className="mt-6">
          {integrated.isPending ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--faint)]">Loading integrated projects…</p>
          ) : integrated.isError ? (
            <p className="py-10 text-center font-mono text-sm text-[var(--red)]">Couldn't load integrated projects. Pull down or reopen to retry.</p>
          ) : (integrated.data?.projects ?? []).length === 0 && (xStats.data?.integrated ?? 0) === 0 ? (
            <div className="border border-dashed border-[var(--border)] px-4 py-12 text-center" style={{ borderRadius: "var(--radius)" }}>
              <p className="font-mono text-sm text-[var(--dim)]">Nothing integrated yet — tap 🧩 INTEGRATE INTO STACK on any project or X idea card</p>
              <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[var(--faint)]">
                SEND TO MUSE only judges a repo (ADOPT / TAKE-IDEAS / BUILD SKILL…). Integrate is the doing step: pick Auto (from the verdict), 🥷 Steal patterns, 💡 Take ideas, 🛠️ Build skill, 🧩 Extend skill, ✅ Adopt or 🧪 Trial — Muse steals the patterns, banks the rules, or drafts the skill for real and the result lands here with its artifacts.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {(integrated.data?.projects ?? []).map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  flagPending={flagMutation.isPending}
                  usefulPending={usefulMutation.isPending}
                  analysisPending={analysisMutation.isPending}
                  spacePending={spaceMutation.isPending}
                  buildPending={buildMutation.isPending}
                  musePending={museMutation.isPending}
                  integratePending={integrateMutation.isPending}
                  onFlag={(id, flag) => flagMutation.mutate({ id, flag })}
                  onQueueUseful={(id) => usefulMutation.mutate(id)}
                  onAnalyse={(id) => analysisMutation.mutate(id)}
                  onQueueSpace={(id) => spaceMutation.mutate(id)}
                  onQueueBuild={(id) => buildMutation.mutate(id)}
                  onQueueMuse={(id) => museMutation.mutate(id)}
                  onQueueIntegrate={(id, mode) => integrateMutation.mutate({ projectId: id, mode })}
                />
              ))}
              {(integrated.data?.projects ?? []).length === 0 && (xStats.data?.integrated ?? 0) > 0 && (
                <p className="py-6 text-center font-mono text-sm text-[var(--dim)]">No GitHub projects integrated yet — {(xStats.data?.integrated ?? 0)} X idea{(xStats.data?.integrated ?? 0) === 1 ? "" : "s"} integrated; see them on the 𝕏 X Ideas board with the ✅ INTEGRATED badge.</p>
              )}
            </div>
          )}
        </section>
        )}

        <footer className="mt-10 border-t border-[var(--border)] pt-4">
          <p className="font-mono text-xs leading-relaxed text-[var(--faint)]">
            Research first — GitHub facts are read from each repo and its issues on the day reported; X facts are read
            from the original post via FxTwitter at search time, and counts grow after that read. Nothing installs, publishes
            or spends except through your explicit tap: 🧩 INTEGRATE drafts &amp; banks only, 🏗️ TURN INTO SPACE / CREATE A SPACE builds that one Space.
          </p>
        </footer>
      </main>
    </div>
  );
}
