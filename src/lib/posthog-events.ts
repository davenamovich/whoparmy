export const POSTHOG_EVENTS = [
  "$pageview",
  "cta_clicked",
  "signin_completed",
  "signup_completed",
  "research_completed",
  "prompt_copied",
  "agent_connected",
  "first_generation",
] as const;

export type PostHogEvent = (typeof POSTHOG_EVENTS)[number];
type Properties = Record<string, unknown>;

const ALLOWED: Record<PostHogEvent, readonly string[]> = {
  "$pageview": ["$current_url"],
  cta_clicked: ["cta", "path"],
  signin_completed: ["method"],
  signup_completed: ["source"],
  research_completed: ["duration_bucket", "mode"],
  prompt_copied: ["surface"],
  agent_connected: [],
  first_generation: ["surface"],
};

function pathname(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/")) return undefined;
  const path = value.split(/[?#]/, 1)[0];
  return path && !path.includes("\\") && path.length <= 500 ? path : undefined;
}

export function sanitizePostHogEvent(event: string, properties: Properties = {}): Properties {
  if (!POSTHOG_EVENTS.includes(event as PostHogEvent)) return {};
  const allowed = ALLOWED[event as PostHogEvent];
  const clean: Properties = {};
  for (const key of allowed) {
    const value = properties[key];
    if (event === "$pageview" && key === "$current_url") {
      const path = pathname(value);
      if (path) clean[key] = path;
    } else if (event === "cta_clicked" && key === "path") {
      const path = pathname(value);
      if (path) clean[key] = path;
    } else if (event === "cta_clicked" && key === "cta" && value === "start_agent") {
      clean[key] = value;
    } else if (event === "signin_completed" && key === "method" && value === "whop") {
      clean[key] = value;
    } else if (event === "signup_completed" && key === "source" && value === "beta") {
      clean[key] = value;
    } else if (event === "research_completed" && key === "duration_bucket" && ["<30s", "30-120s", ">120s"].includes(String(value))) {
      clean[key] = value;
    } else if (event === "research_completed" && key === "mode" && typeof value === "string" && value.length <= 40 && /^[a-z0-9_-]+$/i.test(value)) {
      clean[key] = value;
    } else if (event === "prompt_copied" && key === "surface" && ["build", "beta"].includes(String(value))) {
      clean[key] = value;
    } else if (event === "first_generation" && key === "surface" && ["doors", "clips"].includes(String(value))) {
      clean[key] = value;
    }
  }
  return clean;
}
