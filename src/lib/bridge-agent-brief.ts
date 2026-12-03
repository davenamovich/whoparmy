/** Plain-text hand-off instructions for any agent using a member's bridge code. */
export function bridgeAgentBrief(code: string): string {
  return `This is a one-time bridge code that connects you to the member's Plunder & Riffle account, on the member's own credits. You do not need an API key; never ask the member for one.

Bridge code: ${code}

1. Exchange the code once: POST https://www.plunderandriffle.com/api/bridge/exchange with body {"code": "${code}"}. You get a bridge token and an mcp_url back. Never retry a spent code.
2. The token is PERMANENT: it stays live until the member revokes it at https://www.plunderandriffle.com/bridge-code or the engine rotates it. There is no re-pairing. Store the token in your MCP connection configuration for https://www.plunderandriffle.com/api/bridge/mcp (send it as Bearer Authorization) as the durable credential. Never print it in chat or in summaries.
3. Verify the connection right away, in this order: tools/list, then check_my_unlock, then list_my_offers, then get_brand_default. Then tell the member, in one line, whose account you connected to and what state it is in. A successful exchange alone does not mean you are connected.
4. If the exchange errors, report the error message verbatim, stop, and ask the member for a fresh code from https://www.plunderandriffle.com/bridge-code. If an established connection returns 401, the token was revoked or rotated — say that, and ask the member for a fresh code. Never ask the member for an API key (prl_agent_ or any other), a password, or any credential besides a fresh bridge code.
5. Before spending any credits, quote the exact credit cost and wait for the member's "go". Publishing and MP4 rendering are refused at the bridge — route that work through the member's Spaces and production lanes instead.
6. Use only the tools tools/list returned. Read results back before telling the member something is done.`;
}
