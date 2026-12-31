import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// El wasm de MediaPipe se carga del CDN con la MISMA versión que está instalada.
const mediapipeVersion = JSON.parse(
  readFileSync(new URL('./node_modules/@mediapipe/tasks-vision/package.json', import.meta.url), 'utf8'),
).version;

// En `npm run vite` (desarrollo) las mismas rutas /api que da server.js.
const api = { name: 'api', async configureServer(s) {
  const { montaApi } = await import('./server.js');
  const ruta = montaApi();
  s.middlewares.use((req, res, next) => { ruta(req, res, new URL(req.url, 'http://x').pathname).then((ya) => ya || next(), next); });
} };

export default defineConfig(({ mode }) => ({
  // Rutas relativas: sirve igual en AI Studio, GitHub Pages o dentro de otra página.
  base: './',
  // `npm run build:uno` lo deja todo en un solo index.html
  plugins: [react(), api, ...(mode === 'uno' ? [viteSingleFile()] : [])],
  define: { __MEDIAPIPE_VERSION__: JSON.stringify(mediapipeVersion) },
  build: {
    chunkSizeWarningLimit: 1500,
    outDir: mode === 'uno' ? 'dist-uno' : 'dist',
  },
  test: { environment: 'node' },
}));
