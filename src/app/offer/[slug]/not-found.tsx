export default function OfferNotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 bg-background px-6 text-center text-foreground">
      <h1 className="text-xl font-bold">That offer isn’t live.</h1>
      <p className="text-sm text-muted-foreground">
        It was never published, or it has been stopped. Check the link you were given.
      </p>
      <a
        href="/"
        className="rounded-full border border-border px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-muted-foreground"
      >
        Plunder &amp; Riffle
      </a>
    </main>
  );
}
