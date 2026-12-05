import { notFound } from "next/navigation";
import { getSessionOperator } from "@/lib/site-gate";
import { MemoryGraphPanel } from "@/components/memory-graph-panel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * /admin/memory-graph — the operator's Mnemos memory graph.
 *
 * Designated operators only; everyone else gets a 404, matching
 * /admin. Mirrors the /agents memory graph in meme-loop-engine (an
 * agent's Mnemos memories as a searchable, clickable graph), pointed
 * at the shared Mnemos Bridge store instead of one instance's local
 * store: the data read is server-side (see /api/admin/memory-graph)
 * and the bridge token never reaches the browser.
 */
export default async function MemoryGraphPage() {
  const operator = await getSessionOperator();
  if (!operator) notFound();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        Admin · Mnemos Bridge
      </p>
      <h1 className="mt-1 text-2xl font-bold">Memory graph</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        What the shared Mnemos store remembers — the same graph model as the /agents
        dashboard, drawn from the Bridge. Bigger, brighter dots are stronger memories;
        faint ones are fading. Click a dot to read it, correct it, or forget it, search
        by meaning, and export the whole graph as JSON or Markdown.
      </p>
      <div className="mt-6">
        <MemoryGraphPanel />
      </div>
    </main>
  );
}
