import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "manic-docs",
    workersDev: true,
    domains: ["www.manicjs.tech", "manicjs.tech"],
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-07",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      VINEXT_KV_CACHE: bindings.kv({ id: "8d1c1f8b13b74b54afd3b64a94c1ae1c" }),
      IMAGES: bindings.images(),
    },
  }),
});
