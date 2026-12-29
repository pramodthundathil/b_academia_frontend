import { cpSync, readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The browser only ever talks to this address, so the sign-in cookie stays same-site.
const api = process.env.API_URL ?? 'http://127.0.0.1:8000'

const realtime = process.env.RT_URL ?? 'http://127.0.0.1:7080'
const proxy = {
  '/api': { target: api, changeOrigin: true },
  '/media': { target: api, changeOrigin: true },
  '/rt': { target: realtime, changeOrigin: true, ws: true }, // live classroom service
}

// Phones and other computers only allow the camera over https. See docs/liveclass/LOCAL_SETUP.md.
const { HTTPS_CERT, HTTPS_KEY } = process.env
const https = HTTPS_CERT && HTTPS_KEY ? { cert: readFileSync(HTTPS_CERT), key: readFileSync(HTTPS_KEY) } : undefined

// Fonts and picture decoders that some PDFs need. The book reader asks for them at /pdfjs/.
for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs'])
  cpSync(new URL(`node_modules/pdfjs-dist/${folder}`, import.meta.url), new URL(`public/pdfjs/${folder}`, import.meta.url), { recursive: true })

export default defineConfig({
  worker: { format: 'es' },
  plugins: [react(), tailwindcss()],
  server: { proxy, https },
  preview: { proxy, https },
})
