import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { BASE } from './src/constants.ts'

const CSP = `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; connect-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'none'`

// CSP as a meta tag (GitHub Pages cannot set response headers). Only injected
// during builds: `vite dev` needs unsafe-inline styles (Svelte HMR) and
// non-https-scheme assets, which would break under this policy.
function csp() {
  return {
    name: 'csp-meta',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      )
    },
  }
}

export default defineConfig({
  plugins: [svelte(), csp()],
  base: BASE,
  build: {
    // The bundle is a single chunk with no dynamic imports, so no
    // <link rel="modulepreload"> is emitted and the polyfill Vite injects by
    // default (~0.7 kB) can never run its observer. Re-enable if code splitting
    // is ever introduced (which would also need a new SW precache manifest).
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        index: './index.html',
        sw: './src/sw.js',
      },
      output: {
        // Intentionally unhashed: the SW precache manifest in src/sw.js
        // hard-codes these filenames. Re-enabling [hash] or emitting extra
        // chunks requires updating that manifest (or switching to a generated
        // manifest such as workbox / vite-plugin-pwa).
        assetFileNames: 'assets/[name].[ext]',
        chunkFileNames: 'assets/[name].js',
        entryFileNames: (chunkInfo) => {
          return chunkInfo.name === 'sw' ? 'sw.js' : 'assets/[name].js'
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
  },
  resolve: process.env.VITEST
    ? {
        conditions: ['browser'],
      }
    : undefined,
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler',
      },
    },
  },
})
