# manic-docs — Vercel → Cloudflare Workers (vinext) migration notes

Repo: `manic-js/docs` · Worker name: `manic-docs` · branch: `feat/cloudflare-workers`

Scope: additive patches only. No Vercel settings, deployments, or projects were
changed by this migration, and the sister `manic` app demo on Vercel is untouched.
Existing Next.js scripts, source, and config remain intact; the Workers path is
added alongside (`build:vinext` / `deploy:vinext`). No PR merge from this thread.

## What was added

- `cloudflare.config.ts` — Worker `manic-docs`, entrypoint
  `vinext/server/fetch-handler`, compatibility date `2026-12-07`, `ASSETS`
  binding, `htmlHandling: "none"`, `notFoundHandling: "none"` (no SPA fallback),
  `runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"]` so API, OG
  image, and `/_next/image` routes are handled by the Worker before the ASSETS
  fallback (per https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/).
  Also declares `workersDev: true`, custom domains `www.manicjs.tech` +
  `manicjs.tech`, the `VINEXT_KV_CACHE` KV binding (ISR data cache), and the
  `IMAGES` binding. The Cloudflare Vite plugin must be configured for App
  Router as `cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } })`
  (vinext's own Cloudflare template); a bare `cloudflare()` fails the upload
  with a `react-server` condition error and mis-emits bundle manifests.
- `proxy.ts` — additive apex host check: `manicjs.tech` → 301 to
  `www.manicjs.tech` (same behaviour as the old Vercel platform redirect,
  now handled in-Worker for the apex custom domain).
- `vite.config.mts` — pre-existing `fumadocsMdx` + `vinext()` plugins preserved;
  added the Cloudflare Vite plugin and a `tailwindcss` resolve alias (below).
  Renamed from `vite.config.ts` because vinext is ESM-only and Vite loads a
  `.ts` config as CommonJS in this package (same rename as prior migrations).
- `package.json` — additive scripts (`build:vinext`, `deploy:vinext`,
  `workers:types`) and dependencies (`vinext`, `@vinext/cloudflare`, `vite`,
  `cf`, `@cloudflare/vite-plugin`, `@vitejs/plugin-rsc`). All pre-existing
  scripts/deps preserved except the React bump below.
- `tsconfig.json` — added `.cloudflare/types` to `include`, plus
  `compilerOptions.paths` mapping `cf/config` to
  `@cloudflare/config/dist/public.d.mts` (same fix as prior migrations).
- `.gitignore` — generated output ignores (`/dist/`, `.cloudflare/`, `.wrangler/`).

## Required deviations (vinext hard requirements, proven in prior migrations)

- `react`/`react-dom` bumped to `^19.3.1` and `react-server-dom-webpack@^19.3.1`
  added: vinext App Router mode refuses React < 19.3.1
  ("App Router requires react, react-dom, and react-server-dom-webpack 19.3.1 or later").
- `@vitejs/plugin-rsc` pinned to exact `0.5.37`: with `0.5.41` the SSR build
  fails (`'virtual:vite-rsc/encryption-key' is only available in 'rsc' environment`);
  `0.5.37` (vinext's peer floor) builds cleanly.
- `tailwindcss` resolve alias in `vite.config.mts`: rolldown-vite's CSS
  `@import` resolution does not follow the `style` export condition for the
  bare `tailwindcss` specifier (build fails `ENOENT .../tailwindcss`); the exact
  specifier is aliased to `node_modules/tailwindcss/index.css`. Vite/Workers
  build only — the Next.js/PostCSS path is unchanged.

## Known gaps

- **OG images (`/og/docs/:slug+`) — FIXED on Workers**: the route previously
  used `@takumi-rs/image-response` (native Rust renderer, marked
  `serverExternalPackages` in `next.config.mjs`), which returned **HTTP 500**
  on the deployed Worker because the native payload cannot load in the
  Workers sandbox (verified 2026-12-07). The route now uses `@vercel/og`
  (`ImageResponse`, Satori + resvg-wasm under the hood; vinext ships
  `vinext:og-inline-fetch-assets` / `vinext:og-assets` support for exactly
  this on Workers) behind the same URL shape
  (`/og/docs/<slug>/image.webp`, see `getPageImage` in `lib/source.ts`),
  same 1200×630 layout, tab colours, title/description, and Inter fonts
  (now fetched lazily inside the handler, cached — workerd rejects fetch in
  global scope). `@vercel/og` returns PNG, so the canonical `.webp` URL now
  serves `image/png` bytes (content-type is authoritative). Verified on
  `https://manic-docs.marban.workers.dev`: framework, API, core and CLI
  slugs all return HTTP 200 `image/png` (1200×630); the takumi dependency
  and its `serverExternalPackages` entry were removed as part of the swap.
- **Custom domains pending DNS cleanup**: attaching `www.manicjs.tech` fails
  with `[100117] Hostname already has externally managed DNS records` because
  the imported zone still contains the old Vercel A records for `www` and the
  apex. Delete those A/ALIAS records in the Cloudflare zone (and add the CAA
  `issue` records for `letsencrypt.org`, `sectigo.com`, `pki.goog`), then
  redeploy — the domains declared in `cloudflare.config.ts` attach
  automatically. Until then `https://www.manicjs.tech` resolves via
  Cloudflare to the old (paused) Vercel origin and returns 503; the Worker is
  live at `https://manic-docs.marban.workers.dev`.
- `vinext` warns the `webpack` key handling from `next.config.mjs` is ignored on
  the Workers path (pre-existing config, left untouched).
- Proxy/middleware (`proxy.ts`) and metadata routes (`/llms.txt`, `/llms-full.txt`,
  `/api/search`, sitemap/robots) build as Worker routes; verify redirects
  (e.g. `/docs` → `/docs/framework` from `next.config.mjs`) on the deployed Worker.

## Verification

- `bun run build:vinext` exit 0 — routes `/`, `/api/search`, `/docs/:slug*`,
  `/llms-full.txt`, `/llms.mdx/docs/:slug*`, `/llms.txt`, `/og/docs/:slug+`;
  assets emitted under `.cloudflare/output/.../assets/` including
  `_next/static/media` fonts.
- `bun run types:check` exit 0.
- Legacy Next.js build: Turbopack was OOM-killed on the migration host (exit
  137, twice); `next build --webpack` compiled successfully ("✓ Compiled
  successfully in 87s") before being interrupted during its TypeScript phase.
  The Next.js source/config path is unchanged by this branch (additive only,
  plus the React 19.3.1 bump above), so re-run `bun run build` on a
  higher-memory host to confirm the legacy path end-to-end.
- Deployed Worker `manic-docs` (bindings: `ASSETS`, `VINEXT_KV_CACHE` KV,
  `IMAGES`); `GET /` and `GET /docs/framework/getting-started` return HTTP 200
  with real docs content on `https://manic-docs.marban.workers.dev`.
  `next/image` URLs (`/_next/image?url=%2Fpics%2F…`) return HTTP 200
  `image/*` via the Images optimizer; direct `/pics/*`, fonts, `/llms.txt`,
  and `/api/search` also verified 200. Unknown paths and `/api/docs` return
  real 404s (no SPA fallback). Headless Chromium renders the homepage and a
  docs page with no error overlay. See the migration log for this change for
  full evidence (status codes, version IDs, log paths).
