import { readdir } from "node:fs/promises";
import path from "node:path";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { KIT_PRODUCTS } from "@/lib/kit-gate";
import { resolveKitAccessForUser } from "@/lib/kit-gate-server";
import type { KitAccessState } from "@/lib/kit-gate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SLUG = "song-studio";

async function listKitFiles(dir: string, prefix = ""): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const out: string[] = [];
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...(await listKitFiles(path.join(dir, entry.name), rel)));
    else out.push(rel);
  }
  return out.sort();
}

export default async function SongStudioKitPage() {
  const product = KIT_PRODUCTS[SLUG];

  // Prepared 2026-12-05 (space-to-git-to-whop S3 prep): until the S5
  // Whop product exists and its plan id + checkout URL are read back
  // into SPACE_CATALOG, KIT_PRODUCTS has no song-studio entry. Render
  // the kit description with an honest not-on-sale-yet panel instead
  // of a dead buy button; the standard states below take over the
  // moment the catalog entry is filled.
  if (!product) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <p className="text-sm text-muted-foreground"><a href="/kits/">← All kits</a></p>
        <h1 className="mt-4 text-4xl font-bold">Song Studio — Replication Kit</h1>
        <p className="mt-4 text-lg">
          Everything needed to rebuild the Song Studio Space in your own Muse:
          the build prompt, the narrowed catalog (6 content types, 12 styles with
          their full generation profiles), the executor definitions, and the keys
          map. Your first song is free on the public studio page — this kit is the
          one-time purchase that makes the studio yours.
        </p>
        <section className="mt-8 rounded-lg border p-6">
          <h2 className="text-xl font-semibold">Not on sale yet</h2>
          <p className="mt-2">
            The Song Studio kit is being prepared for the store. When it opens it
            will be <strong>$19 one-time</strong> — unlocks the Space and includes
            the full replication kit. Access only: no credits are bundled with
            the purchase.
          </p>
        </section>
      </main>
    );
  }

  let state: KitAccessState = "signed-out";
  try {
    const user = await getWhopUser();
    const resolved = await resolveKitAccessForUser(user, SLUG);
    state = resolved?.state ?? "purchase";
  } catch (err) {
    if (!(err instanceof UnauthorizedError)) throw err;
  }

  const entitled = state === "invited" || state === "purchased";
  const files = entitled ? await listKitFiles(path.join(process.cwd(), "kit-files", SLUG)) : [];

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-sm text-muted-foreground"><a href="/kits/">← All kits</a></p>
      <h1 className="mt-4 text-4xl font-bold">Song Studio — Replication Kit</h1>
      <p className="mt-4 text-lg">
        Everything needed to rebuild the Song Studio Space in your own Muse:
        the build prompt, the narrowed catalog (6 content types, 12 styles with
        their full generation profiles), the executor definitions, and the keys
        map. Your first song is free on the public studio page — this kit is the
        one-time purchase that makes the studio yours.
      </p>

      {state === "signed-out" && (
        <section className="mt-8 rounded-lg border p-6">
          <h2 className="text-xl font-semibold">Get the kit</h2>
          <p className="mt-2">
            <strong>${product.priceUsd} one-time</strong> — unlocks the Space and includes the full
            replication kit. Access only: no credits are bundled with the purchase.
          </p>
          <p className="mt-4 flex gap-3">
            <a className="rounded bg-primary px-4 py-2 text-primary-foreground" href={product.checkoutUrl}>
              Buy on Whop — ${product.priceUsd}
            </a>
            <a className="rounded border px-4 py-2" href={`/api/auth/whop?next=/kits/${SLUG}`}>
              Sign in
            </a>
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Invited? Sign in with the account your invite was sent to — invited members download free, no purchase needed.
          </p>
        </section>
      )}

      {state === "purchase" && (
        <section className="mt-8 rounded-lg border p-6">
          <h2 className="text-xl font-semibold">Get the kit</h2>
          <p className="mt-2">
            <strong>${product.priceUsd} one-time</strong> — unlocks the Space and includes the full
            replication kit. Access only: no credits are bundled with the purchase.
          </p>
          <p className="mt-4">
            <a className="rounded bg-primary px-4 py-2 text-primary-foreground" href={product.checkoutUrl}>
              Buy on Whop — ${product.priceUsd}
            </a>
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Already bought or invited under a different account? Sign in with that account and this page opens.
          </p>
        </section>
      )}

      {state === "invited" && (
        <section className="mt-8 rounded-lg border p-6">
          <h2 className="text-xl font-semibold">You were invited — this kit is on your record</h2>
          <p className="mt-2">No purchase needed. Your downloads are live below.</p>
        </section>
      )}

      {state === "purchased" && (
        <section className="mt-8 rounded-lg border p-6">
          <h2 className="text-xl font-semibold">This kit is on your record</h2>
          <p className="mt-2">Your downloads are live below.</p>
        </section>
      )}

      {entitled && (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">Kit files</h2>
          <ul className="mt-3 list-disc pl-6">
            {files.map((f) => (
              <li key={f}>
                <a className="underline" href={`/api/kits/${SLUG}/files/${f}`}>{f}</a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">
            Read MANIFEST.json first — it lists every file with its sha256 so you can verify what you received.
          </p>
        </section>
      )}
    </main>
  );
}
