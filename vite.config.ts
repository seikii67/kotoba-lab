import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import type { ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// kuromoji's package entry is the Node build (fs + path). The prebuilt browser
// bundle ships the XHR dictionary loader that reads /kuromoji-dict/.
const kuromojiBrowser = fileURLToPath(new URL('./node_modules/kuromoji/build/kuromoji.js', import.meta.url));

// The dictionary files are gzip bytes served under a .bin suffix so the static
// server does not add Content-Encoding: gzip (kuromoji gunzips them itself).
function rawKuromojiDict() {
  const rewrite = (req: { url?: string }, _res: unknown, next: () => void) => {
    if (req.url?.startsWith('/kuromoji-dict/raw/')) {
      const [pathname, query] = req.url.split('?');
      req.url = `${pathname.replace('/kuromoji-dict/raw/', '/kuromoji-dict/')}.bin${query ? `?${query}` : ''}`;
    }
    next();
  };
  return {
    name: 'raw-kuromoji-dict',
    configureServer(server: { middlewares: { use: (fn: typeof rewrite) => void } }) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server: { middlewares: { use: (fn: typeof rewrite) => void } }) {
      server.middlewares.use(rewrite);
    },
  };
}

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
  plugins: [react(), tailwindcss(), rawKuromojiDict()],
  resolve: {
    alias: [{ find: /^kuromoji$/, replacement: kuromojiBrowser }],
  },
  // A tunnel or custom domain sends its own Host header; allow it so the page
  // loads through https://<domain> instead of being rejected as unknown.
  server: {
    port: 5173,
    allowedHosts: true,
    proxy: { '/anki': ankiProxy, '/jisho': jishoProxy },
    watch: { ignored: ['**/public/kuromoji-dict/**'] },
  },
  preview: { port: 4173, allowedHosts: true, proxy: { '/anki': ankiProxy, '/jisho': jishoProxy } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
