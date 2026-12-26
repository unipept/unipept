// Plugins
import vue from "@vitejs/plugin-vue"
import vuetify, { transformAssetUrls } from "vite-plugin-vuetify"
import markdownPages from "./build/markdown.ts"
import { docsSearch } from "./build/search.ts"

// Utilities
import { defineConfig, configDefaults } from "vitest/config"
import type { Plugin } from "vite"
import { readFileSync } from "node:fs"
import { fileURLToPath, URL } from "node:url"

// The GitHub Pages build (PAGES=true in pages.yml) is served under /unipept/.
const pages = process.env.PAGES === "true";
const baseURL = pages ? "/unipept/" : "/";

/**
 * GitHub Pages cannot send the COOP and COEP headers that SharedArrayBuffer needs, so the Pages build loads
 * coi-serviceworker, which adds them from a service worker. In the image, nginx sends them.
 */
function crossOriginIsolation(): Plugin {
    return {
        name: "coi-serviceworker",
        apply: "build",
        generateBundle() {
            this.emitFile({
                type: "asset",
                fileName: "coi-serviceworker.js",
                source: readFileSync(new URL("./node_modules/coi-serviceworker/coi-serviceworker.min.js", import.meta.url))
            });
        },
        transformIndexHtml: () => [
            { tag: "script", attrs: { src: `${baseURL}coi-serviceworker.js` }, injectTo: "head-prepend" }
        ]
    };
}

// https://vitejs.dev/config/
const docsDir = fileURLToPath(new URL("./src/content/docs", import.meta.url))

export default defineConfig({
    envPrefix: ['VITE_', 'MAX_PEPTONIZER_'],
    base: baseURL,
    plugins: [
        markdownPages({
            srcDir: docsDir,
            base: baseURL,
            apiComponent: "@/components/docs/ApiReference.vue"
        }),
        docsSearch({ srcDir: docsDir, base: baseURL }),
        vue({
            include: [/\.vue$/, /\.md$/],
            template: { transformAssetUrls }
        }),
        // https://github.com/vuetifyjs/vuetify-loader/tree/next/packages/vite-plugin
        vuetify({
            autoImport: true,
            styles: {
                configFile: "./src/styles/settings.scss"
            }
        }),
        pages && crossOriginIsolation(),
    ],
    define: {
        APP_VERSION: JSON.stringify(process.env.npm_package_version)
    },
    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url))
        },
        extensions: [
            ".js",
            ".json",
            ".jsx",
            ".mjs",
            ".ts",
            ".tsx",
            ".vue",
        ],
    },
    server: {
        port: 3000,
        // Prevents Vite 8 from eagerly warming up virtual Vuetify SASS modules
        // before vite-plugin-vuetify has populated its tempFiles map, which
        // causes spurious "Pre-transform error" warnings on startup.
        preTransformRequests: false,
        headers: {
            "Cross-Origin-Opener-Policy": "same-origin",
            "Cross-Origin-Embedder-Policy": "require-corp"
        }
    },
    preview: {
        headers: {
            "Cross-Origin-Opener-Policy": "same-origin",
            "Cross-Origin-Embedder-Policy": "require-corp",
            // The answer 304 to a request for a cached file has none of these headers, and without them Safari does
            // not start a web worker
            "Cache-Control": "no-store"
        }
    },
    build: {
        chunkSizeWarningLimit: 1000,
        rolldownOptions: {
            // Suppress INVALID_ANNOTATION warnings from @vueuse/core — the library places
            // /* #__PURE__ */ comments in positions that Rolldown does not support; this is
            // a known upstream issue and does not affect runtime behaviour.
            onwarn(warning, warn) {
                if (warning.code === 'INVALID_ANNOTATION') return;
                warn(warning);
            },
            output: {
                // Keep Vue runtime and vueuse in the same vendor chunk to avoid a
                // Rolldown cross-chunk init ordering bug where init_runtime_dom_esm_bundler
                // is called in a lazy chunk before it is defined.
                manualChunks: (id: string) => {
                    if (
                        id.includes('/node_modules/vue/') ||
                        id.includes('/node_modules/@vue/') ||
                        id.includes('/node_modules/@vueuse/')
                    ) {
                        return 'vendor-vue';
                    }
                }
            }
        }
    },
    optimizeDeps: {
        exclude: ["vuetify"],
        include: [
            "d3",
            "localforage",
            "marked",
            "html-to-image"
        ]
    },
    test: {
        exclude: [...configDefaults.exclude, 'tests/e2e/**'],
        // Vuetify components import their CSS, which only Vite can load.
        server: { deps: { inline: ['vuetify'] } },
        coverage: {
            provider: 'v8',
            include: ['src/**/*.{ts,vue}'],
            exclude: ['src/**/*.spec.ts', 'src/**/*.d.ts'],
            reporter: ['text-summary', 'json-summary', 'html'],
        },
    }
})
