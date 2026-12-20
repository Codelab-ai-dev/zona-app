import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * Fills public/sw.js with the list of built files to precache and a build id,
 * so the app opens offline on any page and each deploy updates the worker.
 */
function pwaPrecache(): Plugin {
  let outDir = 'dist'
  let files: string[] = []
  return {
    name: 'zona-pwa-precache',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    generateBundle(_options, bundle) {
      files = Object.keys(bundle)
        .filter((f) => f.startsWith('assets/') && !f.endsWith('.map'))
        .sort()
        .map((f) => `/${f}`)
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js')
      const buildId = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 12)
      const sw = readFileSync(swPath, 'utf8')
        .replace("'__BUILD_ID__'", JSON.stringify(buildId))
        .replace('/* __PRECACHE__ */ []', JSON.stringify(files))
      writeFileSync(swPath, sw)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pwaPrecache()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    // In development the Go API runs on :8080; same-origin calls avoid CORS.
    proxy: {
      '/api': 'http://localhost:8080',
      // OAuth for MCP clients (#50); only answers with MCP_OAUTH_ENABLED=true.
      '/oauth': 'http://localhost:8080',
      '/.well-known/oauth-authorization-server': 'http://localhost:8080',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
