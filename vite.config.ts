import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'مُرْتَقٍ · Murtaqi',
        short_name: 'مُرْتَقٍ',
        description: 'اقرأ وارتقِ — متابعة حفظ القرآن للأطفال',
        theme_color: '#4f46e5',
        background_color: '#eef2ff',
        display: 'standalone',
        orientation: 'any',
        dir: 'rtl',
        lang: 'ar',
        start_url: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        importScripts: ['/push-sw.js'],
        navigateFallback: '/index.html',
        // لعبة رحلة النور صفحة مستقلة، فلا تُستبدل بصفحة التطبيق
        navigateFallbackDenylist: [/^\/nour(\/|$)/],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['quran/**'],
        runtimeCaching: [
          {
            // المصحف: السورة اللي اتفتحت مرة بتفضل على الجهاز
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/quran/'),
            handler: 'CacheFirst',
            options: { cacheName: 'quran-v18', cacheableResponse: { statuses: [200] } }
          },
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } }
          }
        ]
      }
    })
  ]
})
