# Deploy OpenMAIC to Cloudflare Workers

This fork can deploy to **Cloudflare Workers** (via [OpenNext](https://opennext.js.org/cloudflare)) in addition to the upstream Vercel / Docker targets. Vercel and Docker are unchanged — the Cloudflare support is additive.

> **TL;DR** — Click the **Deploy to Cloudflare** button in the README, set your build/deploy commands to the OpenNext ones (below), add at least one LLM provider key, deploy.

---

## One-click deploy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/xiangnanscu/OpenMAIC)

The button clones this repo into your own GitHub account and wires up **Workers Builds** for continuous deploys. During setup:

| Field | Value |
| --- | --- |
| **Build command** | `pnpm run build:cf` |
| **Deploy command** | `pnpm exec wrangler deploy` |

> Cloudflare can auto-detect Next.js, but setting the two commands explicitly guarantees the OpenNext adapter runs. `build:cf` produces `.open-next/worker.js`, which `wrangler deploy` then uploads.

### Provider keys in the deploy form

The button shows a short list of **optional** LLM-provider secrets, sourced from [`.dev.vars.example`](.dev.vars.example) (Cloudflare reads that file, not the 90-key `.env.example`). **Fill in only the provider(s) you use — leave the rest blank.** No single provider is required; the app treats them all as optional.

> **If the form marks a field as required** (e.g. `OPENAI_API_KEY`) and won't let you leave it blank, either type a throwaway value (it's only used if you select that provider's model — delete it later) **or** skip the button entirely and deploy via the dashboard/CLI below, which never forces a value.

Any key can be added or changed after deploy under *Workers & Pages → your Worker → Settings → Variables & Secrets*. See [`.env.example`](.env.example) for the complete list of supported keys (LLM providers, TTS/ASR, search, image/video, `ACCESS_CODE`, ...).

---

## Deploy from your machine (CLI)

```bash
pnpm install                     # installs @opennextjs/cloudflare + wrangler
pnpm exec wrangler login         # once, to auth your Cloudflare account

pnpm run preview:cf              # build + run in the local workerd runtime (prod-accurate)
pnpm run deploy:cf               # build + deploy to your Cloudflare account
```

Set secrets from the CLI instead of the dashboard if you prefer:

```bash
pnpm exec wrangler secret put OPENAI_API_KEY
pnpm exec wrangler secret put ANTHROPIC_API_KEY
# ...one per provider key you use
```

---

## What was added (and why it stays merge-friendly)

Everything is in **new files** or **tiny, clearly-commented edits**, so pulling upstream stays clean:

| File | Change |
| --- | --- |
| `wrangler.jsonc` | **new** — Worker name, bindings, compat flags. |
| `open-next.config.ts` | **new** — OpenNext build config; sets `CF_WORKERS` so the child `next build` skips `output: 'standalone'`. |
| `next.config.ts` | 3 small additive edits: `output` gate, `outputFileTracingIncludes` (bundles prompt `.md` files), dev-only OpenNext binding init. |
| `.dev.vars.example` | **new** — short, all-optional secrets template the deploy button shows (instead of the 90-key `.env.example`). |
| `package.json` | `+2` devDeps (`@opennextjs/cloudflare`, `wrangler`), `+3` scripts (`build:cf`, `preview:cf`, `deploy:cf`), and a `cloudflare.bindings` block (optional descriptions for the deploy form). |
| `.gitignore` | ignore `.open-next/`, `.wrangler/`, `cloudflare-env.d.ts`. |
| `README*.md` | one "Deploy to Cloudflare" badge next to the Vercel badge. |

### Version coupling — important when merging upstream

`@opennextjs/cloudflare` pins the `next` version it supports. This fork uses **`@opennextjs/cloudflare@~1.15.0`**, which supports `next@^16.0.10` (upstream is currently `next@16.1.2`).

- Newer OpenNext (`1.16+`) raised the floor to `next@^16.1.5`, and `1.19+` to `next@^16.2.6`.
- **When you merge an upstream bump of `next`**, bump `@opennextjs/cloudflare` to a version whose `peerDependencies.next` covers the new Next version (check `npm view @opennextjs/cloudflare@<v> peerDependencies.next`), then re-run `pnpm install`.

---

## Known limitations on Workers (vs. Vercel/Docker)

The Workers runtime has **no native modules** and **no writable/persistent filesystem**. These paths degrade on Cloudflare (the rest of the app works):

| Feature | Status on Workers | Notes |
| --- | --- | --- |
| **PDF image extraction / OCR** | ❌ unavailable | Uses native `sharp` (`lib/pdf/pdf-providers.ts`). The route errors when hit; text-based flows are unaffected. |
| **Server-side disk persistence** — classroom storage, usage logs, async job store, classroom-media streaming | ❌ unavailable | Reads/writes local disk (`lib/server/*-storage.ts`, `classroom-job-store.ts`, `app/api/classroom-media/**`). Same limitation already applies on Vercel serverless. Most client data uses IndexedDB (Dexie) and is unaffected. To make these durable on Workers, wire them to **R2/KV/D1** bindings. |
| **`next/image` optimization** | ✅ via Cloudflare Images | The `IMAGES` binding in `wrangler.jsonc` handles this (sharp is not used). |
| **`maxDuration: 300`** (`vercel.json`) | n/a | Ignored on Workers. Long AI streams rely on wall-clock streaming; use the **Workers Paid** plan for reliable long-running requests (CPU limits are higher there). |

### Worker size limit

Worker scripts are capped (**3 MiB** compressed on Free, **10 MiB** on Paid). OpenMAIC is heavy (LangGraph, multiple AI SDKs, fonts). If `deploy:cf` fails with a size error, use the **Workers Paid** plan; if it still exceeds 10 MiB, prefer the Docker/Vercel path for that build.

---

## Optional: caching (ISR)

The app is almost entirely dynamic, so no incremental cache is configured. If you add `revalidate`/ISR, wire an R2-backed cache in `open-next.config.ts` — see the [OpenNext caching docs](https://opennext.js.org/cloudflare/caching).
