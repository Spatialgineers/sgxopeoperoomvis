// node herramientas/fotos.mjs <carpeta>
// Le saca la foto a cada .glb que no la tenga (luffy.glb → luffy.foto.webp, 320 x 240). Córrelo antes de sube_estante.mjs.
// Pide Playwright: npm i --no-save playwright && npx playwright install chromium
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), THREE = path.join(AQUI, '../node_modules/three'), dir = path.resolve(process.argv[2] ?? '');
if (!process.argv[2] || !fs.existsSync(dir)) { console.log('Uso: node herramientas/fotos.mjs <carpeta>'); process.exit(1); }
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.log('Falta Playwright: npm i --no-save playwright && npx playwright install chromium'); process.exit(1); }
const L = fs.readdirSync(dir, { recursive: true }).filter((f) => /\.glb$/i.test(f) && !['webp', 'png', 'jpg'].some((e) => fs.existsSync(path.join(dir, f.replace(/\.glb$/i, `.foto.${e}`)))));
const PAGINA = `<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module">
import * as T from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'; import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const cargador = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/three/examples/jsm/libs/draco/')).setMeshoptDecoder(MeshoptDecoder); // los comprimidos también
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(320, 240); r.toneMapping = T.ACESFilmicToneMapping;
const env = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
window.foto = async (u) => { const g = (await cargador.loadAsync(u)).scene, s = new T.Scene(); s.background = new T.Color('#13243c'); s.environment = env; s.environmentIntensity = 0.7; g.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(g).getBoundingSphere(new T.Sphere()), c = new T.PerspectiveCamera(30, 4 / 3, b.radius / 100, b.radius * 20), k = new T.DirectionalLight('#fff1d6', 2.4); k.position.set(-2, 3, 4); s.add(g, k);
  c.position.copy(b.center).add(new T.Vector3(0.5, 0.35, 1).normalize().multiplyScalar(b.radius * 3.6)); c.lookAt(b.center); r.render(s, c); return r.domElement.toDataURL('image/webp', 0.86); };
window.lista = true;</script>`;
const s = http.createServer((q, res) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), [base, rel] = u.startsWith('/three/') ? [THREE, u.slice(7)] : u.startsWith('/glb/') ? [dir, u.slice(5)] : [null, ''];
  if (!base) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGINA); return; }
  const f = path.normalize(path.join(base, rel)); if (!f.startsWith(base + path.sep) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.wasm') ? 'application/wasm' : 'model/gltf-binary' }); fs.createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise((o) => s.once('listening', o));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
await p.goto(`http://127.0.0.1:${s.address().port}/`); await p.waitForFunction('window.lista');
let bien = 0;
for (const f of L) try {
  const d = await p.evaluate((u) => window.foto(u), '/glb/' + f.split(path.sep).map(encodeURIComponent).join('/'));
  fs.writeFileSync(path.join(dir, f.replace(/\.glb$/i, '.foto.webp')), Buffer.from(d.split(',')[1], 'base64')); bien++;
} catch (e) { console.log('NO', f, e.message.split('\n')[0]); }
await b.close(); s.close(); console.log(`${bien} de ${L.length} fotos`);
