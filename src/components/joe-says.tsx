/**
 * JoeSays — Joe, the P&R spokesman, as the on-page host (Dave, 2026-11-28:
 * "Get Joe in on this"). Reach has its mascot guide the onboarding; Joe is
 * ours. Lines follow Joe's writer card (~/workspace/video-engine/characters/
 * joe.md): plain, calm, a neighbour's heart, no guru words, never a price,
 * never a pitch — the pitch is never the point; the wink is.
 */
export function JoeSays({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-primary font-display text-lg font-black text-primary-foreground shadow-[var(--de-shadow-soft)]">
        J
      </div>
      <div className="relative rounded-3xl rounded-tl-md border border-border bg-card px-4 py-3 shadow-[var(--de-shadow-soft)]">
        <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[var(--de-teal-dark)] uppercase">Joe · your host</p>
        <p className="mt-1 text-sm leading-relaxed">{children}</p>
      </div>
    </div>
  );
}
