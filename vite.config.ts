import { defineConfig } from 'vitest/config';
import type { ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Browser calls go to our own /anki path, and Vite forwards them to AnkiConnect
// server-side. That avoids AnkiConnect's CORS allowlist entirely.
const ankiProxy: ProxyOptions = {
  target: 'http://127.0.0.1:8765',
  changeOrigin: true,
  rewrite: (path) => path.replace(/^\/anki/, '/'),
  configure(proxy) {
    proxy.on('proxyReq', (proxyReq) => {
      proxyReq.removeHeader('origin');
      proxyReq.removeHeader('referer');
    });
  },
};

// Jisho's API has no CORS headers, so the browser asks our own /jisho path and
// Vite forwards it to jisho.org server-side.
const jishoProxy: ProxyOptions = {
  target: 'https://jisho.org',
  changeOrigin: true,
  rewrite: (path) => path.replace(/^\/jisho/, ''),
  configure(proxy) {
    proxy.on('proxyReq', (proxyReq) => {
      proxyReq.removeHeader('origin');
      proxyReq.removeHeader('referer');
    });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/anki': ankiProxy, '/jisho': jishoProxy } },
  preview: { port: 4173, proxy: { '/anki': ankiProxy, '/jisho': jishoProxy } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
