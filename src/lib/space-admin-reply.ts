/**
 * The pure half of lib/space-admin.ts: the error type and the MCP
 * reply parser, kept import-free so the unit tests can load them
 * without the server-only bridge stack.
 */

export class SpaceAdminError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface McpReplyShape {
  result?: {
    content?: Array<{ type: string; text?: string }>;
    structuredContent?: Record<string, unknown>;
    isError?: boolean;
  };
  error?: { code?: number; message?: string };
}

/**
 * One MCP tool reply → its payload. Throws SpaceAdminError on a
 * transport-level error (502) and on a tool-level refusal (403, the
 * tool's own text — e.g. the platform-operator refusal).
 */
export function parseToolReply(reply: McpReplyShape): Record<string, unknown> {
  if (reply.error) {
    throw new SpaceAdminError(502, reply.error.message ?? "The engine returned an error.");
  }
  const result = reply.result;
  if (!result) throw new SpaceAdminError(502, "The engine returned no result.");
  const text = result.content?.find((c) => c.type === "text")?.text ?? "";
  if (result.isError) {
    throw new SpaceAdminError(403, text || "The engine refused the admin call.");
  }
  if (result.structuredContent) return result.structuredContent;
  if (text) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
    } catch {
      // Plain-words reply, not JSON — hand it back as text.
    }
    return { text };
  }
  return {};
}
