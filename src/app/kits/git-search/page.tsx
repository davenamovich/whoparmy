import { readdir } from "node:fs/promises";
import path from "node:path";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { KIT_PRODUCTS, bundleCreditsForPrice } from "@/lib/kit-gate";
import { resolveKitAccessForUser } from "@/lib/kit-gate-server";
import type { KitAccessState } from "@/lib/kit-gate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SLUG = "git-search";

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

export default async function GitSearchKitPage() {
  const product = KIT_PRODUCTS[SLUG];
  const credits = bundleCreditsForPrice(product.priceUsd);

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
      <h1 className="mt-4 text-4xl font-bold">Git Search — Replication Kit</h1>
      <p className="mt-4 text-lg">
        Everything needed to rebuild the Git Search Space in your own Muse:
        the build prompt, the full Space source and schema, the action
        contracts, the bundled skills, and the keys map. Git Search scouts
        GitHub and X for projects worth stealing ideas from — measured
        verdicts, stack-fit rulings, and the winning ideas banked as written
        standards. Super Muse itself is free — this kit is the one-time
        purchase.
      </p>

      {state === "signed-out" && (
        <section className="mt-8 rounded-lg border p-6">
          <h2 className="text-xl font-semibold">Get the kit</h2>
          <p className="mt-2">
            <strong>${product.priceUsd} one-time</strong> — includes <strong>{credits} API credits</strong> added
            to your account when you buy (50% of the price back as credits).
          </p>
          <p className="mt-4 flex gap-3">
            <a className="rounded bg-primary px-4 py-2 text-primary-foreground" href={product.checkoutUrl ?? undefined}>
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
            <strong>${product.priceUsd} one-time</strong> — includes <strong>{credits} API credits</strong> added
            to your account when you buy (50% of the price back as credits).
          </p>
          <p className="mt-4">
            <a className="rounded bg-primary px-4 py-2 text-primary-foreground" href={product.checkoutUrl ?? undefined}>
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
          <p className="mt-2">Your downloads are live below — and your {credits} bundled API credits came with the purchase.</p>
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
