---
name: gpt-researcher
description: "GPT Researcher — local deep-research tool (house-wired): an autonomous research agent that plans sub-queries, searches, scrapes the actual pages, and writes a multi-section, APA-cited markdown report. Use when a question needs a sourced, written report."
---

# GPT Researcher — local deep-research tool (house-wired)

GPT Researcher (github.com/assafelovic/gpt-researcher, Apache-2.0) installed locally at Dave's order, 2026-11-23: an autonomous research agent that plans sub-queries, searches, scrapes the actual pages, and writes a multi-section, APA-cited markdown report. Pinned: **gpt-researcher 0.17.0** in `~/workspace/tools/gpt-researcher-venv` (plus ddgs 9.16.1 and the house retriever plugin gptr-house-retriever 1.0.0). The repo itself is NOT cloned; the PyPI package is the install.

Use when: a question needs a **sourced, written report** — market/topic research, best-practice roundups, competitive landscape, "write me a brief on X" — especially when the deliverable is the report file itself and citations matter.

Use something else when:
- A quick fact or a couple of pages suffice → `browser.search` / `browser.open` (faster, no report overhead).
- A quick cited answer or decision (probability/choice/score) → Parallel connector (`web_search` / `web_decisions`) or Exa (custom.exa) — seconds, not minutes.
- The platform's built-in deep research is already running the question → don't duplicate it; gptr is the local, file-producing lane (runs on Dave's own Starimg tokens, output lands in the workspace, works inside executor/cron contexts where a browser session isn't available).

## Run it

```
~/workspace/tools/bin/gptr "<research question>" [--type research|resource|outline|detailed|deep] [--timeout SECONDS]
```

- Output: `~/workspace/research/gpt-researcher/<slug>-<date>.md` (+ a `.log` beside it). The command prints the path and a 3-line summary (title · words · sources · duration · tool-estimated cost).
- Types map to the package's ReportTypes: research (default `research_report`), resource, outline, detailed, `deep` (deep-research mode; breadth 3 / depth 2 defaults — slower, reserve for big questions).
- Typical standard run: ~2 minutes, ~2,500 words, ~15 sources (smoke test, 2026-11-23). The tool's dollar cost figure is an OpenAI-price-table estimate — actual billing is Starimg tokens at the Luna multiplier; treat the number as an estimate only.

## Hard rules

- **Timeout is a cap, not a suggestion.** GPT Researcher has a known intermittent-hang issue (upstream #1764). gptr kills the whole child process group at the timeout (default 600s). Never run the package's API directly without an equivalent cap.
- **Verify the report, don't trust the exit code.** A run can "succeed" with a 45-word fallback ("I could not gather any source material…") when retrieval or scraping silently fails — that is a FAILED run. Before presenting any report, check: word count in the thousands, multiple `##` sections, a References section with real URLs. The run log (`.log` next to the report) shows scrape counts per sub-query.
- **No real keys, ever.** The child process receives only the vault surrogate for `custom.starimg` in `OPENAI_API_KEY` (fetched in-memory by gptr via `dynamic_credential_entry`, injected into the child env, never printed or written to disk — the codex-starimg pattern). Config lives in `~/workspace/tools/gpt-researcher.env` and holds only the placeholder `__SURROGATE_FROM_VAULT__` plus non-secret settings. Never paste a real key into that file, the wrapper, or a report.

## How it's wired (config: ~/workspace/tools/gpt-researcher.env)

- **LLM:** Starimg OpenAI-compatible endpoint (`OPENAI_BASE_URL=https://ai.starimg.ru/v1`, provider `openai` — the generic provider honors that env var). FAST/SMART/STRATEGIC all `openai:gpt-6-luna` — Dave's house drafting/judgment model and the cheapest multiplier (0.3) on Starimg, which serves no flash-class model. Proof call verified from a plain local process before wiring (2026-11-23).
- **Embeddings: none, on purpose.** Starimg serves no embeddings endpoint (verified: POST /v1/embeddings → 404). `CONTEXT_FILTER=keyword` selects the package's local BM25 context filter (per `gpt_researcher/context/select.py`), so no embedding model is ever built.
- **Retriever: `parallel`** — a house plugin (`~/workspace/tools/gpt-researcher/house-retriever/`, registered via the package's `gpt_researcher.retrievers` entry-point group) that routes search through the house Parallel connector (custom.parallel, keyless free tier). GPT Researcher still scrapes the result pages itself, so citations come from real pages.
  - Why not the package's keyless DuckDuckGo default: ddgs 9.16's Rust HTTP client cannot get traffic out of this VM — verified repeatedly 2026-11-23 across auto and per-engine backends, with and without `DDGS_PROXY` (DNS errors for html.duckduckgo.com, HTTP/2 stream resets, empty parses). One-line upgrade if Dave registers a Tavily key: `RETRIEVER=tavily` (+ `TAVILY_API_KEY` via the vault pattern, never in the env file).
- **Scraping:** `SCRAPER=bs`. `ALLOW_PRIVATE_URLS=true` is REQUIRED in this sandbox: the VM's DNS answers every public host with a synthetic 198.18.0.0/15 address, which the package's SSRF guard classifies as non-public and would skip 100% of scrapes (the guard's own message names this opt-out). The tool only fetches URLs the retriever returned.

## Failure table (all observed live, 2026-11-23)

| Symptom in log | Cause | Fix |
|---|---|---|
| Report = 45-word fallback, "Scraping content from 0 URLs" | Retriever returned nothing (ddgs transport) | Use the `parallel` plugin retriever (default in config) |
| URLs found but "Scraped 0 pages" instantly | SSRF guard rejecting 198.18/15 DNS answers | `ALLOW_PRIVATE_URLS=true` (in config) |
| Run never finishes | Upstream hang (#1764) | gptr's hard timeout kills it; rerun once |
| `Failed to import MCPRetriever` warning | Optional dep absent | Harmless; MCP retriever unused |
