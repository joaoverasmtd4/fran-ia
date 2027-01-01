import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // cópia de teste: o app aponta para o banco dentro do navegador, nunca para o de verdade
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://copia.invalid'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('anon'),
  },
  build: { target: 'es2022' },
  plugins: [
    react(),
    VitePWA({
      disable: true,
      registerType: 'autoUpdate',
      includeAssets: ['icone.svg'],
      // As fontes entram no cache para o app abrir igual sem internet.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'] },
      manifest: {
        name: 'Fran IA',
        short_name: 'Fran',
        lang: 'pt-BR',
        start_url: '/',
        display: 'standalone',
        theme_color: '#131A2A',
        background_color: '#F6F7F9',
        icons: [
          {
            src: 'icone.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
    }),
  ],
});
