import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Vercel and Cloudflare (OpenNext) both want Next's default output; only the
  // Docker/self-host path uses 'standalone'. CF_WORKERS is set by
  // open-next.config.ts. (Cloudflare bits added by the fork — see DEPLOY_CLOUDFLARE.md)
  output: process.env.VERCEL || process.env.CF_WORKERS ? undefined : 'standalone',
  transpilePackages: ['mathml2omml', 'pptxgenjs', '@openmaic/importer'],
  // These agent packages do a runtime `import(specifier)` with a computed
  // specifier (to lazily load node:fs/os/path without breaking browser/Vite
  // builds). webpack can't statically analyze that and bundling it throws
  // "Cannot find module as expression is too dynamic" at runtime on the server
  // (the "Edit with AI" Pro-mode path), which broke the #619 keep-alive e2e.
  // Mark them server-external so Next loads them natively and the dynamic
  // import resolves as a real Node call.
  serverExternalPackages: ['@earendil-works/pi-ai', '@earendil-works/pi-agent-core'],
  // Prompt templates are read at runtime via fs.readFileSync(process.cwd()/...).
  // On serverless targets (Cloudflare Workers, and Vercel/standalone too) those
  // files must be traced into the server bundle or the read fails at runtime.
  // Additive-only; safe on every target. (fork addition — see DEPLOY_CLOUDFLARE.md)
  outputFileTracingIncludes: {
    '/**': ['./lib/prompts/**/*', './lib/pbl/v2/prompts/**/*'],
  },
  experimental: {
    proxyClientMaxBodySize: '200mb',
  },
  async headers() {
    const extraAncestors = process.env.ALLOWED_FRAME_ANCESTORS?.trim();
    const frameAncestors = extraAncestors ? `'self' ${extraAncestors}` : "'self'";

    return [
      {
        source: '/(.*)',
        headers: [
          // X-Frame-Options only supports SAMEORIGIN (no allow-list),
          // so we omit it when custom ancestors are configured.
          ...(!extraAncestors ? [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }] : []),
          {
            key: 'Content-Security-Policy',
            value: `frame-ancestors ${frameAncestors}`,
          },
        ],
      },
    ];
  },
};

// Cloudflare (OpenNext) local dev only: populate Worker bindings for
// `next dev`. No-op on Vercel/Docker/prod builds, and the import is only
// attempted in development so those builds never load @opennextjs/cloudflare.
// (fork addition — see DEPLOY_CLOUDFLARE.md)
if (process.env.NODE_ENV === 'development' && !process.env.VERCEL) {
  import('@opennextjs/cloudflare')
    .then(({ initOpenNextCloudflareForDev }) => initOpenNextCloudflareForDev())
    .catch(() => {
      // @opennextjs/cloudflare not installed (non-Cloudflare contributors) — ignore.
    });
}

export default nextConfig;
