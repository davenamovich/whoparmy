"use client";

import { MemoryGraphPanel } from "@/components/memory-graph-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * /memory-graph — YOUR agent's memory graph.
 *
 * Every signed-in member sees their OWN memory here (Dave,
 * 2026-12-03: "each users on their page not admin") — the placement
 * the /agents original in meme-loop-engine always had. The panel
 * reads /api/member/memory-graph, which resolves the scope from the
 * member's session server-side; this page names no scope and can
 * receive no one else's. Signed out, the API refuses (401 from the
 * session floor, 404 for a stale session) and the panel swaps in
 * the connect card below — a signed-out visitor learns nothing, not
 * even that a graph exists.
 *
 * Actionable since the Slice 1+2 upgrade (2026-12-05): click a
 * memory to correct it or forget it (archive) right here, search
 * by meaning, ask your memory a question, and export as JSON or
 * Obsidian markdown — all through /api/member/memory-graph, which
 * resolves the scope from the session.
 */

const EMPTY_MESSAGE =
  "Your agent's memory graph will appear here once your Muse starts remembering. " +
  "Each thing it learns about you and your work becomes a dot here — and the lines " +
  "between them are how those memories connect.";

function SignInCard() {
  return (
    <Card>
      <CardContent className="space-y-4 py-6">
        <p className="text-sm text-muted-foreground">
          Sign in with Whop and this page shows what your Muse remembers about you —
          every memory it has kept, drawn as a graph, yours to export.
        </p>
        <Button asChild>
          <a href="/api/auth/whop?next=/memory-graph">Connect with Whop</a>
        </Button>
      </CardContent>
    </Card>
  );
}

export default function MemoryGraphPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        Your agent&apos;s memory
      </p>
      <h1 className="mt-1 text-2xl font-bold">Memory graph</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        What your Muse remembers about you — no one else&apos;s. Bigger, brighter dots are
        stronger memories; faint ones are fading. Click a dot to read it, correct it, or
        forget it, search by meaning, and export the whole graph as JSON or Markdown
        whenever you want a copy.
      </p>
      <div className="mt-6">
        <MemoryGraphPanel
          endpoint="/api/member/memory-graph"
          emptyMessage={EMPTY_MESSAGE}
          notFoundFallback={<SignInCard />}
        />
      </div>
    </main>
  );
}
