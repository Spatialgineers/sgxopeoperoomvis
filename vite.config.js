import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// El wasm de MediaPipe se carga del CDN con la MISMA versión que está instalada.
const mediapipeVersion = JSON.parse(
  readFileSync(new URL('./node_modules/@mediapipe/tasks-vision/package.json', import.meta.url), 'utf8'),
).version;

export default defineConfig({
  // Rutas relativas: el HTML final funciona en GitHub Pages, Wix o abierto desde disco.
  base: './',
  plugins: [react(), viteSingleFile()],
  define: {
    __MEDIAPIPE_VERSION__: JSON.stringify(mediapipeVersion),
  },
  build: {
    chunkSizeWarningLimit: 4000,
  },
  test: {
    environment: 'node',
  },
});
