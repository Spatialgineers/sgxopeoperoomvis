// El servidor de Ope Ope Room. Sin dependencias: corre con Node solo (AI Studio y Cloud Run arrancan con `node server.js`).
// Sirve dist/, la lista en vivo del Almacén (/api/almacen) y la configuración pública de Firebase para el SGX Pass.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { montaAlmacen } from './almacen/servidor.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(AQUI, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

export function montaApi({ copia } = {}) {
  let c = copia;
  if (!c) try { c = JSON.parse(fs.readFileSync(path.join(AQUI, 'almacen/copia.json'), 'utf8')); } catch { /* sin copia arranca vacía y se llena en vivo */ }
  const almacen = montaAlmacen({ ...(c ? { copia: c } : {}), sinPieza: /\bni[nñ][oa]s?\b/i });
  let fbCfg = null;
  /** La configuración web de Firebase es pública por diseño. Si AI Studio ya creó la de esta app, manda esa; si no, la del mismo proyecto que publica SGX Schema. */
  async function firebase() {
    if (fbCfg) return fbCfg;
    try { fbCfg = JSON.parse(fs.readFileSync(path.join(AQUI, 'firebase-applet-config.json'), 'utf8')); } catch {
      const r = await fetch('https://schema.spatialgineers.com/api/firebase-config', { signal: AbortSignal.timeout(8000) });
      const j = await r.json();
      if (!r.ok || !j.apiKey) throw new Error('sin configuración');
      fbCfg = { projectId: j.projectId, apiKey: j.apiKey, authDomain: j.authDomain, appId: j.appId, messagingSenderId: j.messagingSenderId };
    }
    return fbCfg;
  }
  return async (req, res, camino) => {
    if (camino === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, piezas: (await almacen.lista()).length })); return true; }
    if (camino === '/api/firebase-config') {
      try { const j = JSON.stringify(await firebase()); res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' }); res.end(j); }
      catch { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end('{}'); }
      return true;
    }
    return almacen.ruta(req, res, camino);
  };
}

function archivo(req, res, camino) {
  const f = path.normalize(path.join(DIST, camino === '/' ? 'index.html' : camino));
  if (!f.startsWith(DIST + path.sep)) return false;
  let st; try { st = fs.statSync(f); } catch { return false; }
  if (!st.isFile()) return false;
  const ext = path.extname(f), etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  // assets/ lleva huella en el nombre; lo demás se pregunta siempre, para que nadie se quede con lo viejo
  const h = { 'Content-Type': TIPOS[ext] ?? 'application/octet-stream', ETag: etag, 'Cache-Control': camino.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, h); res.end(); return true; }
  if (/\.(html|js|css|json|svg)$/.test(f) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    res.writeHead(200, { ...h, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    if (req.method === 'HEAD') { res.end(); return true; }
    fs.createReadStream(f).pipe(zlib.createGzip()).pipe(res);
    return true;
  }
  res.writeHead(200, { ...h, 'Content-Length': st.size });
  if (req.method === 'HEAD') res.end(); else fs.createReadStream(f).pipe(res);
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const api = montaApi();
  http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups'); // la ventana de Google
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    try {
      const camino = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
      if (await api(req, res, camino) || archivo(req, res, camino)) return;
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('No está');
    } catch (e) {
      if (!(e instanceof URIError)) console.error('[servidor]', e.message);
      if (!res.headersSent) res.writeHead(e instanceof URIError ? 400 : 500);
      res.end();
    }
  }).listen(PORT, '0.0.0.0', () => console.log(`Ope Ope Room en http://0.0.0.0:${PORT}`));
}
