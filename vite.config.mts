import path from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import { kvDataAdapter } from "@vinext/cloudflare/cache/kv-data-adapter";
import { imagesOptimizer } from "@vinext/cloudflare/images/images-optimizer";
import fumadocsMdx from "fumadocs-mdx/vite";
import vinext from "vinext";
import { defineConfig } from "vite";
import fumadocsConfig, { docs } from "./source.config";

export default defineConfig(async () => ({
	plugins: [
		await fumadocsMdx({ default: fumadocsConfig, docs }),
		vinext({
			cache: { data: kvDataAdapter() },
			images: { optimizer: imagesOptimizer() },
		}),
		cloudflare({
			viteEnvironment: {
				name: "rsc",
				childEnvironments: ["ssr"],
			},
		}),
	],
	resolve: {
		alias: [
			{
				// rolldown-vite CSS @import resolution does not follow the
				// "style" export condition for bare `tailwindcss`; point the
				// exact specifier at its stylesheet (Workers build only).
				find: /^tailwindcss$/,
				replacement: path.resolve(import.meta.dirname, "node_modules/tailwindcss/index.css"),
			},
		],
		dedupe: [
			"fumadocs-core",
			"fumadocs-ui",
			"fumadocs-mdx",
			"react",
			"react-dom",
		],
	},
	optimizeDeps: {
		exclude: ["fumadocs-core", "fumadocs-ui"],
	},
	ssr: {
		noExternal: ["fumadocs-core", "fumadocs-ui", "fumadocs-mdx"],
	},
}));
