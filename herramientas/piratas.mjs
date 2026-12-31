// node herramientas/piratas.mjs   saca cada pieza de src/piezas/piratas.js a piezas-piratas/<id>.glb y su foto a public/mini/<id>.webp.
// Los .glb son para llevarlas a otra app (el Almacén, el BATEY). Esta app las hace en código y no los baja. Pide Playwright.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), { chromium } = createRequire(import.meta.url)('playwright');
const PAGINA = `import * as T from 'three'; import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'; import { PIRATAS } from '/src/piezas/piratas.js'; import { aToon, ponLuz } from '/src/scene/toon.js';
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true }); r.setSize(320, 240);
window.ids = Object.keys(PIRATAS).filter((k) => PIRATAS[k].crea);
window.saca = async (id) => { const g = PIRATAS[id].crea(); g.name = id; const b = await new GLTFExporter().parseAsync(g, { binary: true }); let t = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
  const s = new T.Scene(); s.background = new T.Color('#1d3b5e'); let tri = 0; g.traverse((o) => { if (o.isMesh) { tri += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; o.material = aToon(o.material); } }); g.updateMatrixWorld(true); const e = new T.Box3().setFromObject(g).getBoundingSphere(new T.Sphere()), c = new T.PerspectiveCamera(28, 4 / 3, 0.1, 100), k = new T.DirectionalLight('#fff3dc', 3.2); k.position.set(-3, 5, 6); ponLuz('Cielo', [-3, 5, 6]);
  s.add(g, k, new T.HemisphereLight('#bfe4ff', '#7a5a44', 1.6)); c.position.copy(e.center).add(new T.Vector3(0.45, 0.35, 1).normalize().multiplyScalar(e.radius * 3.7)); c.lookAt(e.center); r.render(s, c); return { glb: btoa(t), foto: r.domElement.toDataURL('image/webp', 0.88), tri }; };`;
const v = await build({ root: R, configFile: false, logLevel: 'error', define: { 'import.meta.env.BASE_URL': '"./"', __MEDIAPIPE_VERSION__: '""' }, plugins: [{ name: 'p', resolveId: (i) => (i === 'virtual:p' ? i : null), load: (i) => (i === 'virtual:p' ? PAGINA : null) }], build: { write: false, minify: false, rollupOptions: { input: 'virtual:p', output: { format: 'iife' } } } });
const code = [].concat(v)[0].output[0].code;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.setContent('<body></body>'); await p.addScriptTag({ content: code }); fs.mkdirSync(path.join(R, 'piezas-piratas'), { recursive: true });
for (const id of await p.evaluate(() => window.ids)) { const x = await p.evaluate((i) => window.saca(i), id), g = Buffer.from(x.glb, 'base64'); fs.writeFileSync(path.join(R, 'piezas-piratas', id + '.glb'), g); fs.writeFileSync(path.join(R, 'public/mini', id + '.webp'), Buffer.from(x.foto.split(',')[1], 'base64')); console.log(id.padEnd(13), Math.round(x.tri), 'triángulos', (g.length / 1024 | 0) + ' KB'); }
await b.close();
