# KEYS — Song Studio

The rule: this checklist lists which keys a rebuild needs and where
you get your own. **A kit never contains a key value.** Every value
enters only through your secure entry into your own secure storage.
The Space itself holds no keys — executors work through your
connections via queue + write-back.

Rows are pulled from the house KEYS registry where a row exists
(registry numbers noted); only the rows this Space actually uses are
listed.

| # | Service / key | Used for | Required? | Where you get your own | Start cost | Verification (your Muse runs this) |
|---|---|---|---|---|---|---|
| 1 | **Plunder & Riffle bridge connection** (registry #1) | The connected lane: the hosted Space in your shell, entitlement, and renders on the house engine lanes through your connection. | **Required** for the hosted Space + house-engine renders. Not required for the free front-door first song or a local rebuild. | Join Plunder & Riffle on Whop → get your bridge code (your inviter's prompt, or `/bridge-code`) → your Muse connects with it. The code is shown once; the connection is permanent until you revoke it. | Super Muse (the shell) is free. Engine actions run on credits: 100 free monthly; more at $0.01/credit. | Your Muse reads your spaces list / unlock check: **Song Studio shows as unlocked** on your record. |
| 2 | **Modal account + API token** (kit-specific row — this Space's own-GPU lane) | Your own GPU lane for renders: songs render on your account's GPU credit instead of the shared lanes. Also the engine lane a full self-hosted rebuild runs on. | Optional — the graduation for heavy use; the shared lanes work without it. | modal.com → create an account → add a payment method (their free monthly credit unlocks with a card on file) → create an API token in your workspace settings. **Your account token is never collected by the house** — the per-member lane registers only your engine app's URL + app secret, handed over through the secure capture route (see EXECUTOR.md). | $30/month in recurring credit on their free-Starter terms with a card on file (verified on the house account, 2026-12-05). A 30-second song costs roughly $0.03–0.07 of that credit (house measurement, labeled estimate). | Your engine app's health endpoint answers, then one test render returns a playable audio file whose duration matches the request. |
| 3 | **Kaggle account + API token** (registry #18) | The free batch GPU fallback lane for renders. | Optional — fallback only. The house executor never sends songs over 60 seconds to this lane. | kaggle.com → Settings → Create API token. | Free: 30 GPU-hours/week (house-verified quota on the house account, 2026-12-05). Queue waits can run to hours; the wait is unmetered. Note: the free tier's terms are for research use — read them before building a business on this lane. | Quota read returns your remaining GPU hours. |
| 4 | **Cloudflare API token** (registry #14) | Only if you self-host the front door: the public page + the job-queue Worker + KV store the engine contract runs on. | Optional — self-hosting the front door only. | dash.cloudflare.com → My Profile → API Tokens → create a token scoped to Pages + Workers + KV. | Free account. | Token verify returns active + one Pages read returns your project. |

**Not needed, whatever a generic checklist says:** no key for the
chat/Ralph lane (replies are composed by your own Muse's agent tasks),
no key for the catalog or lyrics drafting (local), and no payment key
anywhere near a page — the store checkout is a hosted link, never an
API call from a page.
