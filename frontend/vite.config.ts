import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { APP_NAME } from './src/brand.ts';

const apiUrl = process.env.API_URL ?? 'http://localhost:4100';
const site = process.env.SITE_ADDRESS;

export default defineConfig({
  define: {
    'import.meta.env.VITE_PUBLIC_ORIGIN': JSON.stringify(site ? `https://${site}` : ''),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      manifest: {
        id: '/',
        name: `${APP_NAME} — математика й фізика`,
        short_name: APP_NAME,
        description:
          'Математика й фізика для 7–11 класів. Тренуйте формули, досліджуйте 3D-моделі та змагайтеся в чотирьох режимах дуелей.',
        theme_color: '#0a0b0d',
        background_color: '#0a0b0d',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        lang: 'uk',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globIgnores: ['images/worlds/*.jpg', 'mogformulas.png'],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,webp,glb,woff,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/api\//, /^\/ws\//],
      },
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: 3000,
    // In Docker the API is reachable as http://api:4100; locally on the host port.
    proxy: {
      '/api': { target: apiUrl },
      '/ws': { target: apiUrl, ws: true },
    },
  },
});
