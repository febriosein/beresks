import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

const versiAplikasi: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version

/**
 * Proxy lokal untuk fungsi Vercel di folder api/ saat `npm run dev`.
 * Kunci DEPLOY_API_KEY dibaca dari .env.local dan hanya dipakai di sisi server.
 */
function apiLokal(): Plugin {
  let apiKey: string | undefined
  return {
    name: 'beresks-api-lokal',
    apply: 'serve',
    configResolved(config) {
      apiKey = loadEnv(config.mode, config.root, '').DEPLOY_API_KEY || undefined
    },
    configureServer(server) {
      server.middlewares.use('/api/impor-jadwal', async (req, res) => {
        try {
          const potongan: Buffer[] = []
          for await (const bagian of req) potongan.push(bagian as Buffer)
          const headers = new Headers()
          for (const [kunci, nilai] of Object.entries(req.headers)) {
            if (typeof nilai === 'string') headers.set(kunci, nilai)
          }
          const request = new Request(`http://${req.headers.host}/api/impor-jadwal`, {
            method: req.method,
            headers,
            body: req.method === 'POST' ? Buffer.concat(potongan) : undefined,
          })
          const modul = await server.ssrLoadModule('/api/impor-jadwal.ts')
          const response: Response = await modul.tanganiImporJadwal(request, { apiKey })
          res.statusCode = response.status
          response.headers.forEach((nilai, kunci) => res.setHeader(kunci, nilai))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (err) {
          console.error('[api-lokal]', err)
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Kesalahan pada server lokal.' }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(versiAplikasi),
  },
  plugins: [
    apiLokal(),
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.png', 'logo.png', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
      manifest: {
        name: 'BereSKS — Jadwal & Tugas Kuliah',
        short_name: 'BereSKS',
        description: 'BereSKS — Aplikasi jadwal kuliah dan pencatat tugas offline-first untuk mahasiswa',
        theme_color: '#006b5a',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Rute server (AI) tidak boleh dilayani dari cache/fallback SPA
        navigateFallbackDenylist: [/^\/api\//]
      }
    })
  ]
})
