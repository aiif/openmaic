// OpenNext (Cloudflare) build config. Consumed by `opennextjs-cloudflare
// build` — which then invokes the repo's own `build` script (next build).
// See DEPLOY_CLOUDFLARE.md for the full Cloudflare deployment guide.
//
// Setting CF_WORKERS here (before the child `next build` is spawned, which
// inherits this env) lets next.config.ts drop `output: 'standalone'` for the
// Worker build without needing a cross-platform inline env var in the npm
// scripts. Vercel/Docker builds never load this file, so they are unaffected.
process.env.CF_WORKERS ||= '1';

import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// Minimal config: the app is almost entirely dynamic (AI generation), so no
// R2-backed incremental cache is wired up — this keeps the one-click deploy
// frictionless (no extra resources to provision). Add an incrementalCache
// override here if you later want ISR/`revalidate` caching.
export default defineCloudflareConfig();
