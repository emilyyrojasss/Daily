import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', registerType: 'prompt', injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,ttf}'] },
      manifest: {
        name: 'My Daily', short_name: 'My Daily', description: 'Bitácora de trabajo personal', lang: 'es-CR', id: '/', start_url: '/', scope: '/',
        display: 'standalone', background_color: '#B998C5', theme_color: '#B12556',
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Se cargan al pedir el PDF; así el servidor de desarrollo no recarga la página en ese momento.
  optimizeDeps: { include: ['jspdf'] },
})
