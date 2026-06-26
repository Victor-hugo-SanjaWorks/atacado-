import { webcrypto } from 'node:crypto';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

if (typeof globalThis.crypto === 'undefined') {
  globalThis.crypto = webcrypto;
}

export default defineConfig({
  build: {
    // evita @rollup/plugin-terser + serialize-javascript quebrando em Node 18 (crypto global)
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/framer-motion')) {
            return 'vendor-motion';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
        }
      }
    }
  },
  server: {
    allowedHosts: ['.ngrok-free.dev', '.ngrok.io'],
    proxy: {
      // API no backend local — evita CORS extra e mantém cookies no mesmo host:porta do Vite.
      '/api': { target: 'http://127.0.0.1:3333', changeOrigin: true }
    }
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'Logo_atacado.jpg'],
      manifest: {
        name: 'Atacado App',
        short_name: 'Atacado',
        description: 'Aplicativo de acesso do Atacado',
        id: 'https://at-jeronimo.app.sanjaworks.com/',
        theme_color: '#0b1020',
        background_color: '#0b1020',
        display: 'standalone',
        orientation: 'portrait',
        start_url: 'https://at-jeronimo.app.sanjaworks.com/',
        scope: 'https://at-jeronimo.app.sanjaworks.com/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico}'],
        globIgnores: ['**/Logo_atacado.png'],
        navigateFallbackDenylist: [/^\/api/],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true
      }
    })
  ]
});
