import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Prompt instead of auto-reload so a pending update never wipes an unsaved timesheet form.
      registerType: 'prompt',
      // Registered from React via virtual:pwa-register/react (see PwaUpdatePrompt).
      injectRegister: false,
      // Icons are already matched by globPatterns; avoid duplicate precache entries.
      includeManifestIcons: false,
      manifest: {
        name: 'Kimaify — Bulk Timesheets for Kimai',
        short_name: 'Kimaify',
        description: 'Bulk timesheet entry for Kimai',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#00A35C',
        background_color: '#FFFFFF',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the app shell only. Kimai API calls (cross-origin, authenticated) are never cached.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/_vercel\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
