// node herramientas/sube_estante.mjs <carpeta> [--prueba]
// Sube tus modelos (.glb) e imágenes (.png .jpg .webp) de One Piece al estante de esta app en Bunny y publica la lista.
// La app los enseña en «One Piece» en menos de diez minutos, sin volver a publicarla.
//
//   mis-assets/
//     Personajes/luffy.glb            → «Luffy», en Personajes
//     Personajes/luffy.foto.webp      → su foto en el buscador (opcional)
//     Frutas/hito-hito.glb
//     Wanted/zoro.png                 → un póster que se puede cortar
//
// La llave sale de tu computadora y no se escribe ni se enseña: BUNNY_API_KEY (la de la cuenta) o BUNNY_STORAGE_KEY (la de la zona).
// Con --prueba dice qué subiría, sin llave y sin tocar nada. Lo que ya está en el estante se queda; un archivo con el mismo nombre lo reemplaza en la lista.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ESTANTE, armaEstante, llano } from '../almacen/indice.mjs';

const ZONA = 'spatialgineers', BASE = new URL(ESTANTE).pathname.slice(1), TOPE = 30e6;
const titulo = (t) => { const n = t.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim(); return n[0].toUpperCase() + n.slice(1); };

/** Lee la carpeta y dice qué es cada cosa. Puro: no usa la red. */
export function planea(dir) {
  const todos = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath ?? f.path, f.name)).sort();
  const foto = (f) => /\.foto\.(png|jpe?g|webp)$/i.test(f), fotos = new Map(todos.filter(foto).map((f) => [f.replace(/\.foto\.\w+$/i, ''), f]));
  const plan = [], mal = [], vistos = new Map();
  const nube = (f, id) => { const b = fs.readFileSync(f); return { archivo: f, nombre: `${id}.${createHash('sha256').update(b).digest('hex').slice(0, 8)}${path.extname(f).toLowerCase()}`, pesa: b.length }; };
  for (const f of todos) {
    if (foto(f) || path.basename(f).startsWith('.')) continue;
    const ext = path.extname(f).toLowerCase(), modelo = ext === '.glb', imagen = /^\.(png|jpe?g|webp)$/.test(ext);
    if (!modelo && !imagen) { mal.push(`${f}: solo .glb, .png, .jpg o .webp (un .fbx o .gltf se convierte antes a .glb)`); continue; }
    const st = fs.statSync(f);
    if (st.size > TOPE) { mal.push(`${f}: pesa ${(st.size / 1e6).toFixed(1)} MB; el tope es ${TOPE / 1e6}. Pásalo por: npx @gltf-transform/cli optimize entra.glb sale.glb --texture-size 1024`); continue; }
    if (modelo) { const fd = fs.openSync(f, 'r'), b = Buffer.alloc(4); fs.readSync(fd, b, 0, 4, 0); fs.closeSync(fd); if (b.toString('latin1') !== 'glTF') { mal.push(`${f}: dice .glb pero no lo es`); continue; } }
    const suelto = path.basename(f, path.extname(f)), rel = path.relative(dir, path.dirname(f)), sub = rel ? titulo(rel.split(path.sep)[0]) : '';
    const id = `o-${llano(`${sub} ${suelto}`).replace(/ /g, '-').slice(0, 58).replace(/-$/, '')}`;
    if (vistos.has(id)) { mal.push(`${f}: se llama igual que ${vistos.get(id)}`); continue; }
    vistos.set(id, f);
    const F = fotos.get(f.slice(0, -path.extname(f).length));
    plan.push({ id, nombre: titulo(suelto), sub, tipo: modelo ? 'modelo' : 'imagen', sube: nube(f, id), foto: F ? nube(F, `${id}.foto`) : null });
  }
  return { plan, mal };
}

async function zona() {
  if (process.env.BUNNY_STORAGE_KEY) return { casa: `https://ny.storage.bunnycdn.com/${ZONA}`, llave: process.env.BUNNY_STORAGE_KEY };
  const k = process.env.BUNNY_API_KEY;
  if (!k) throw new Error('Falta la variable BUNNY_API_KEY (o BUNNY_STORAGE_KEY)');
  const r = await fetch('https://api.bunny.net/storagezone?page=0&perPage=100', { headers: { AccessKey: k, accept: 'application/json' } });
  if (!r.ok) throw new Error(`Bunny respondió ${r.status}`);
  const j = await r.json(), z = (j.Items || j).find((x) => x.Name === ZONA);
  if (!z) throw new Error(`No está la zona ${ZONA}`);
  return { casa: `https://${z.StorageHostname || 'ny.storage.bunnycdn.com'}/${ZONA}`, llave: z.Password, cuenta: k };
}
const pone = async (z, nombre, b, tipo) => {
  const r = await fetch(`${z.casa}/${BASE}${nombre}`, { method: 'PUT', headers: { AccessKey: z.llave, Checksum: createHash('sha256').update(b).digest('hex').toUpperCase(), 'Content-Type': tipo }, body: b, signal: AbortSignal.timeout(300000) });
  if (!r.ok) throw new Error(`${nombre}: Bunny respondió ${r.status}`);
};

async function main() {
  const dir = process.argv[2], prueba = process.argv.includes('--prueba');
  if (!dir || dir.startsWith('--') || !fs.existsSync(dir)) { console.log('Uso: node herramientas/sube_estante.mjs <carpeta> [--prueba]'); process.exit(1); }
  const { plan, mal } = planea(dir);
  for (const p of plan) console.log(`${p.tipo.padEnd(6)}  ${p.id.padEnd(40)} ${p.nombre}${p.sub ? ` · ${p.sub}` : ''}  ${(p.sube.pesa / 1e6).toFixed(2)} MB${p.foto ? '  con foto' : ''}`);
  mal.forEach((m) => console.log('NO    ', m));
  if (prueba || !plan.length) { console.log(`\n${plan.length} para subir, ${mal.length} con problema. No se tocó nada.`); return; }
  const z = await zona();
  // La lista de antes sale del almacenamiento, no del CDN: el CDN puede tener la vieja guardada.
  const r = await fetch(`${z.casa}/${BASE}catalogo.json`, { headers: { AccessKey: z.llave } });
  if (!r.ok && r.status !== 404) throw new Error(`No pude leer la lista actual (${r.status}); no subo nada para no pisarla`);
  const antes = r.ok ? (await r.json()).piezas ?? [] : [];
  let n = 0;
  for (const p of plan) for (const a of [p.sube, p.foto].filter(Boolean)) {
    await pone(z, a.nombre, fs.readFileSync(a.archivo), 'application/octet-stream');
    console.log(`subido ${++n}: ${a.nombre}`);
  }
  const nuevas = plan.map((p) => ({ id: p.id, nombre: p.nombre, sub: p.sub, tipo: p.tipo, url: ESTANTE + p.sube.nombre, foto: p.foto ? ESTANTE + p.foto.nombre : p.tipo === 'imagen' ? ESTANTE + p.sube.nombre : '' }));
  const ids = new Set(nuevas.map((p) => p.id)), piezas = [...antes.filter((p) => !ids.has(p.id)), ...nuevas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  if (armaEstante({ piezas }).length !== piezas.length) throw new Error('La lista nueva no pasa la revisión de la app; no la publico');
  await pone(z, 'catalogo.json', Buffer.from(JSON.stringify({ cuando: new Date().toISOString(), piezas }, null, 1)), 'application/json');
  if (z.cuenta) await fetch(`https://api.bunny.net/purge?url=${encodeURIComponent(`${ESTANTE}catalogo.json*`)}`, { method: 'POST', headers: { AccessKey: z.cuenta } }).catch(() => {});
  console.log(`\nListo: ${nuevas.length} subidas, ${piezas.length} en el estante. Salen en la app en menos de diez minutos.`);
}
if (path.basename(process.argv[1] ?? '') === 'sube_estante.mjs') main().catch((e) => { console.error(e.message); process.exit(1); });
