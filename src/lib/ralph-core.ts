export type RalphReplyParseResult<T extends string> =
  | { kind: "parsed"; text: string; actions: T[]; remember: string | null }
  | { kind: "fallback"; text: string; actions: T[] };

const FALLBACK_ACTIONS = ["make_content", "free_audit", "memory"] as const;

export function parseRalphReply<T extends string>(raw: string, menu: readonly T[]): RalphReplyParseResult<T> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw.replace(/^```json?|```$/g, "").trim()) as {
      reply?: string;
      actions?: string[];
      remember?: string | null;
    };
    const text = (parsed.reply ?? "").trim();
    if (!text) return null;
    const actions = (parsed.actions ?? []).filter((action): action is T => menu.includes(action as T)).slice(0, 3);
    const remember = parsed.remember && parsed.remember.trim().length > 3 ? parsed.remember.trim().slice(0, 500) : null;
    return { kind: "parsed", text, actions: actions.length ? actions : [...FALLBACK_ACTIONS] as T[], remember };
  } catch {
    return { kind: "fallback", text: raw.slice(0, 1200), actions: [...FALLBACK_ACTIONS] as T[] };
  }
}
