// ==========================================
// PIEZAS PIRATAS TOON, hechas en código y nuestras: formas gordas, cantos redondos, colores planos.
// No copian barcos, banderas ni personajes de nadie. herramientas/piratas.mjs las saca a .glb para otras apps (el BATEY).
// Cada función devuelve un THREE.Group nuevo, en unidades sueltas: quien la usa la centra y la escala.
// ==========================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const C = { madera: '#8f5a34', oscura: '#5c3520', clara: '#c48d57', oro: '#e8b035', oroViejo: '#b9782a', hierro: '#4a5266', acero: '#cfdae8', hueso: '#eadfc4', navy: '#18233c', rojo: '#b52b28', tela: '#efe2c4', cian: '#00ddff', verde: '#39b54a', hoja: '#2fa84f', arena: '#ffd98c', papel: '#f1cf92', negro: '#1b1a22' };
const mats = new Map();
/** Un material por color, compartido. `luz`: se enciende solo. */
const M = (color, { luz = 0, vidrio = 0, doble = false, metal = 0 } = {}) => {
  if (color === C.hierro && !metal) metal = 0.75; if (color === C.acero && !metal) metal = 1; if (color === C.oroViejo && !metal) metal = 0.8;
  const k = [color, luz, vidrio, doble, metal].join();
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: metal ? 0.35 : 0.75, metalness: metal, ...(luz ? { emissive: color, emissiveIntensity: luz } : {}), ...(vidrio ? { transparent: true, opacity: 1 - vidrio } : {}), side: doble ? THREE.DoubleSide : THREE.FrontSide }));
  return mats.get(k);
};
/** La veta corre a lo largo de la geometría: [x, y, z, 1]. */
export function veta(geo, k = 1) { geo.boundingBox ?? geo.computeBoundingBox(); const t = geo.boundingBox.getSize(new THREE.Vector3()).toArray(), i = t.indexOf(Math.max(...t)); return [0, 1, 2].map((j) => (j === i ? 0.9 : 9) * k).concat(1); }
const conVeta = new Map();
function vetea(m, geo) { // madera con su veta, y lo demás con desgaste
  const c = `#${m.color.getHexString()}`, madera = [C.madera, C.oscura, C.clara].includes(c), g = madera ? veta(geo) : [0, 0, 0, m.emissiveIntensity > 1 || m.transparent ? 0 : -1], k = m.uuid + g.join();
  if (!conVeta.has(k)) { const n = m.clone(); n.userData.grano = g; conVeta.set(k, n); }
  return conVeta.get(k);
}
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), V2 = (x, y) => new THREE.Vector2(x, y);
/** Pone una malla: geometría, color, posición, giro (radianes) y escala. */
const pon = (g, geo, m, p = [0, 0, 0], r = [0, 0, 0], s = 1) => {
  const o = new THREE.Mesh(geo, vetea(typeof m === 'string' ? M(m) : m, geo));
  o.position.set(...p); o.rotation.set(...r); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s);
  g.add(o); return o;
};
const caja = (x, y, z, r = 0.06) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2.1, y / 2.1, z / 2.1));
const cil = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
const bola = (r, n = 24) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));
const torno = (P, n = 28) => new THREE.LatheGeometry(P.map(([x, y]) => V2(x, y)), n);
const tubo = (P, r, n = 32, k = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => V(...p))), n, r, k);
const saca = (forma, grueso, bisel = 0.03) => { const g = new THREE.ExtrudeGeometry(forma, { depth: grueso, bevelEnabled: bisel > 0, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 3, curveSegments: 20 }); g.translate(0, 0, -grueso / 2); return g; };
const forma = (P) => { const f = new THREE.Shape(); P.forEach(([x, y], i) => (i ? f.lineTo(x, y) : f.moveTo(x, y))); f.closePath(); return f; };
/** Azar con semilla: la misma pieza sale igual siempre. */
const dado = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

const engranaje = (r, dientes, grueso) => {
  const P = [];
  for (let i = 0; i < dientes * 4; i++) { const a = (i / (dientes * 4)) * Math.PI * 2, R = i % 4 < 2 ? r : r * 0.8; P.push([Math.cos(a) * R, Math.sin(a) * R]); }
  return saca(forma(P), grueso, grueso * 0.18);
};
const rayo = () => forma([[0.1, 0.52], [-0.3, -0.06], [-0.04, -0.06], [-0.14, -0.52], [0.3, 0.1], [0.04, 0.1]]);

function moneda(r = 0.2, g = new THREE.Group()) {
  const m = M(C.oro, { metal: 1 });
  pon(g, cil(r, r, r * 0.26, 24), m);
  pon(g, new THREE.TorusGeometry(r * 0.88, r * 0.11, 8, 24), M(C.oroViejo, { metal: 1 }), [0, r * 0.12, 0], [Math.PI / 2, 0, 0]);
  return g;
}

function cofre() {
  const g = new THREE.Group(), azar = dado(77), oro = M(C.oro, { metal: 1 });
  pon(g, caja(2.3, 1.1, 1.5, 0.1), C.madera, [0, 0.55, 0]);
  pon(g, caja(2.06, 0.3, 1.26, 0.05), C.negro, [0, 1.02, 0]);
  for (const y of [0.32, 0.74]) pon(g, caja(2.34, 0.05, 1.54, 0.02), C.oscura, [0, y, 0]);
  for (const x of [-0.86, 0.86]) { pon(g, caja(0.24, 1.18, 1.62, 0.05), oro, [x, 0.56, 0]); for (const y of [0.25, 0.85]) pon(g, bola(0.065, 12), C.oroViejo, [x, y, 0.82]); }
  for (const x of [-1.12, 1.12]) for (const z of [-0.72, 0.72]) pon(g, caja(0.2, 1.16, 0.2, 0.06), oro, [x, 0.55, z]);
  // la tapa, abierta
  const t = new THREE.Group(); t.position.set(0, 1.08, -0.72); t.rotation.x = -1.05; g.add(t);
  const media = new THREE.CylinderGeometry(0.75, 0.75, 2.3, 28, 1, false, 0, Math.PI);
  pon(t, media, C.madera, [0, 0.05, 0.75], [0, Math.PI / 2, Math.PI / 2].map((v, i) => (i === 1 ? 0 : v)).map((v, i) => (i === 0 ? 0 : v)), 1).rotation.set(0, 0, Math.PI / 2);
  for (const x of [-0.86, 0.86]) pon(t, new THREE.CylinderGeometry(0.81, 0.81, 0.24, 28, 1, false, 0, Math.PI), oro, [x, 0.05, 0.75]).rotation.set(0, 0, Math.PI / 2);
  pon(t, caja(2.34, 0.14, 1.56, 0.04), oro, [0, 0.02, 0.75]);
  // cerradura con engranaje
  pon(g, caja(0.5, 0.56, 0.16, 0.07), oro, [0, 0.86, 0.8]);
  pon(g, engranaje(0.17, 8, 0.06), C.cian, [0, 0.88, 0.9]).material = M(C.cian, { luz: 1.2 });
  // el botín
  pon(g, bola(0.95), oro, [0, 0.86, 0], [0, 0, 0], [1.05, 0.52, 0.62]);
  for (let i = 0; i < 46; i++) { const a = azar() * 6.28, d = Math.sqrt(azar()), m = moneda(0.17); m.position.set(Math.cos(a) * d * 0.95, 1.12 + (1 - d) * 0.3, Math.sin(a) * d * 0.56); m.rotation.set(azar() - 0.5, azar() * 3, azar() - 0.5); g.add(m); }
  [[C.rojo, -0.4, 0.24], [C.cian, 0.45, 0.1], [C.verde, 0.05, 0.4]].forEach(([c, x, z]) => pon(g, new THREE.OctahedronGeometry(0.2, 0), M(c, { luz: 0.35 }), [x, 1.42, z], [0.4, x, 0.3], [1, 1.2, 1]));
  return g;
}

export function centella() {
  const g = new THREE.Group(), oro = M(C.oro, { metal: 1 });
  // la hoja: larga y con su curva; lomo oscuro y filo claro
  const x = (t) => 0.34 * t * t, L = 4.1, izq = [], der = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24, w = 0.15 - 0.03 * t; izq.push([x(t) - w, t * L]); der.push([x(t) + w, t * L]); }
  pon(g, saca(forma([...izq, [x(1.04) + 0.12, L * 1.075], ...der.reverse()]), 0.05, 0.02), C.acero, [0, 0.12, 0]);
  const lomo = izq.map(([a, b]) => [a + 0.13, b]).reverse();
  pon(g, saca(forma([...izq, ...lomo]), 0.09, 0.012), '#5d7396', [0, 0.12, 0]);
  // la guarda, un engranaje; el mango, trenzado
  pon(g, engranaje(0.42, 9, 0.12), oro, [0, 0.06, 0], [Math.PI / 2, 0, 0]);
  pon(g, cil(0.15, 0.13, 0.12), C.oroViejo, [0, 0.18, 0]);
  pon(g, cil(0.125, 0.135, 1.35, 16), C.negro, [0, -0.68, 0]);
  for (let i = 0; i < 6; i++) for (const z of [-1, 1]) pon(g, new THREE.OctahedronGeometry(0.085, 0), C.hueso, [0, -0.18 - i * 0.21, z * 0.11], [0, 0, 0], [0.8, 1, 0.4]);
  pon(g, bola(0.17, 16), oro, [0, -1.4, 0], [0, 0, 0], [1, 0.75, 1]);
  pon(g, tubo([[0, -1.42, 0], [0.18, -1.62, 0.05], [0.1, -1.86, 0.02], [0.24, -2.1, 0]], 0.035), C.rojo);
  return g;
}

function timon() {
  const g = new THREE.Group(), oro = M(C.oro, { metal: 1 });
  pon(g, new THREE.TorusGeometry(1, 0.13, 14, 48), C.madera);
  pon(g, new THREE.TorusGeometry(1, 0.055, 8, 48), oro, [0, 0, 0.115]); pon(g, new THREE.TorusGeometry(1, 0.055, 8, 48), oro, [0, 0, -0.115]);
  const mango = torno([[0, -0.03], [0.07, 0], [0.055, 0.12], [0.1, 0.3], [0.075, 0.44], [0.1, 0.52], [0, 0.58]], 14), palo = torno([[0.05, 0], [0.085, 0.2], [0.05, 0.42], [0.085, 0.66], [0.05, 0.86]], 14);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a), r = [0, 0, a - Math.PI / 2]; pon(g, palo, C.clara, [c * 0.12, s * 0.12, 0], r); pon(g, mango, C.madera, [c * 1.12, s * 1.12, 0], r); }
  pon(g, engranaje(0.36, 10, 0.24), oro); pon(g, saca(rayo(), 0.05, 0.015), M(C.cian, { luz: 1.1 }), [0, 0, 0.17], [0, 0, 0], 0.42);
  return g;
}

function ancla() {
  const g = new THREE.Group();
  pon(g, new THREE.TorusGeometry(0.25, 0.075, 12, 28), C.oro, [0, 1.62, 0]);
  pon(g, torno([[0.09, -1.3], [0.16, -1.1], [0.1, 0], [0.13, 1.2], [0.16, 1.32], [0, 1.4]], 18), C.hierro);
  pon(g, torno([[0, -0.82], [0.12, -0.78], [0.09, -0.3], [0.14, 0], [0.09, 0.3], [0.12, 0.78], [0, 0.82]], 16), C.madera, [0, 0.95, 0], [0, 0, Math.PI / 2]);
  pon(g, tubo([[-1.05, -0.42, 0], [-0.78, -1.0, 0], [0, -1.32, 0], [0.78, -1.0, 0], [1.05, -0.42, 0]], 0.14, 40, 14), C.hierro);
  for (const s of [-1, 1]) pon(g, saca(forma([[0, 0.42], [-0.32, -0.22], [0, -0.1], [0.32, -0.22]]), 0.16, 0.05), C.hierro, [s * 1.1, -0.28, 0], [0, 0, -s * 0.32]);
  pon(g, tubo([[0, 1.5, 0.12], [0.35, 1.1, 0.24], [-0.22, 0.5, 0.2], [0.24, 0, -0.18], [-0.2, -0.5, 0.18], [0.4, -0.85, 0.2]], 0.065, 60, 8), C.clara);
  return g;
}

/** Calavera nuestra: un ojo hueco y el otro, un engranaje encendido. El cráneo sale de una esfera moldeada: sienes, cuencas, pómulos y nariz. */
function craneo(n) {
  const geo = new THREE.SphereGeometry(1, n, Math.round(n * 0.75)), P = geo.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(), g = (d, r) => Math.exp(-(d * d) / (r * r));
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); const n = v.clone(), f = Math.max(0, n.z);
    v.set(n.x * 0.84, n.y * 0.95 + 0.1, n.z * (n.z < 0 ? 1.12 : 0.92));                                   // más hondo que ancho
    if (n.y < -0.1) { const k = Math.min(1, (-0.1 - n.y) / 0.9); v.x *= 1 - 0.34 * k; v.z = v.z * (1 - 0.28 * k) + (n.z > 0 ? 0.16 * k : -0.1 * k); } // la cara se afina
    v.x -= Math.sign(n.x) * 0.1 * g(n.y - 0.05, 0.3) * g(n.z - 0.45, 0.35);                                 // sienes
    for (const s of [-1, 1]) {
      const d = c.set(s * 0.37, -0.02, 0.93).distanceTo(n); v.addScaledVector(n, -0.34 * g(d, 0.25));       // cuenca
      v.z += 0.09 * g(Math.hypot(n.x - s * 0.38, (n.y - 0.3) * 1.7), 0.26) * f;                             // ceja
      v.addScaledVector(n, 0.13 * g(c.set(s * 0.66, -0.4, 0.64).distanceTo(n), 0.24));                      // pómulo
      v.addScaledVector(n, -0.1 * g(c.set(s * 0.72, -0.68, 0.3).distanceTo(n), 0.26));                      // hueco de la mejilla
    }
    v.z -= 0.24 * g(Math.hypot(n.x * 1.5, n.y + 0.4), 0.17) * f; v.z += 0.07 * g(Math.hypot(n.x * 2.2, n.y + 0.14), 0.18) * f; // nariz y su puente
    P.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); return geo;
}
const CRANEO = {};
function calavera(huesos = true) {
  const g = new THREE.Group(), diente = caja(0.115, 0.2, 0.12, 0.045);
  pon(g, (CRANEO[huesos] ??= craneo(huesos ? 88 : 40)), C.hueso, [0, 0.32, 0]);
  for (const s of [-1, 1]) pon(g, bola(0.2, 20), C.negro, [s * 0.315, 0.3, 0.6], [0, 0, 0], [1.05, 1, 0.6]);
  pon(g, saca(forma([[0, 0.15], [-0.1, -0.09], [-0.02, -0.05], [0.02, -0.05], [0.1, -0.09]]), 0.05, 0.015), C.negro, [0, -0.06, 0.83], [-0.1, 0, 0]);
  pon(g, engranaje(0.15, 9, 0.06), M(C.cian, { luz: 1.5 }), [0.315, 0.3, 0.73], [0, 0.25, 0]);
  // dientes en arco, arriba y abajo, y la quijada
  for (let i = 0; i < 8; i++) { const a = (i - 3.5) * 0.17, x = Math.sin(a) * 0.52, z = 0.28 + Math.cos(a) * 0.47; pon(g, diente, '#f6efdd', [x, -0.46, z], [0, a, 0]); if (i > 0 && i < 7) pon(g, diente, '#efe6cf', [x * 0.94, -0.7, z - 0.03], [0, a, 0], [0.92, 0.85, 1]); }
  pon(g, tubo([[-0.6, -0.12, -0.05], [-0.56, -0.6, 0.12], [-0.34, -0.9, 0.52], [0, -0.96, 0.66], [0.34, -0.9, 0.52], [0.56, -0.6, 0.12], [0.6, -0.12, -0.05]], 0.12, huesos ? 48 : 24, huesos ? 12 : 8), C.hueso);
  pon(g, bola(0.2, 18), C.hueso, [0, -0.9, 0.62], [0, 0, 0], [1.25, 0.72, 0.62]);
  // el pañuelo, con su doblez, el nudo y las puntas
  pon(g, new THREE.SphereGeometry(1.0, huesos ? 64 : 28, huesos ? 24 : 10, 0, Math.PI * 2, 0, 1.2), C.rojo, [0, 0.45, -0.07], [-0.2, 0, 0], [0.9, 0.95, 1.08]);
  pon(g, new THREE.TorusGeometry(0.9, 0.065, huesos ? 10 : 6, huesos ? 64 : 32), C.rojo, [0, 0.78, -0.02], [Math.PI / 2 - 0.2, 0, 0], [0.96, 1.13, 1]);
  pon(g, bola(0.13, 14), C.rojo, [-0.86, 0.62, -0.42]);
  for (const [a, l] of [[0.35, 0.8], [0.85, 0.62]]) pon(g, tubo([[-0.86, 0.6, -0.42], [-1.06 - a * 0.1, 0.46, -0.5], [-1.1, 0.46 - l * 0.5, -0.46 - a * 0.2], [-1.24, 0.5 - l, -0.5]], 0.07, 20, 8), C.rojo, [0, 0, 0], [0, 0, 0], [1, 1, 1.0]);
  if (huesos) for (const s of [-1, 1]) { const h = new THREE.Group(); pon(h, torno([[0, -1.35], [0.13, -1.3], [0.085, -0.95], [0.08, 0], [0.085, 0.95], [0.13, 1.3], [0, 1.35]], 18), C.hueso); for (const y of [-1.36, 1.36]) for (const x of [-0.11, 0.11]) pon(h, bola(0.17, 16), C.hueso, [x, y, 0], [0, 0, 0], [1, 0.95, 0.85]); h.position.set(0, -0.62, -0.5); h.rotation.z = s * 1.05; g.add(h); }
  return g;
}

function sable(g, p, r) {
  const s = new THREE.Group(), P = [], Q = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14, x = 0.32 * t * t; P.push([x - 0.09, t * 1.7]); Q.push([x + 0.12 + 0.07 * Math.sin(t * 3.1), t * 1.7]); }
  pon(s, saca(forma([...P, [0.46, 1.86], ...Q.reverse()]), 0.04, 0.015), C.acero); pon(s, caja(0.5, 0.1, 0.16, 0.04), C.oro); pon(s, cil(0.07, 0.07, 0.42, 12), C.negro, [0, -0.25, 0]); pon(s, bola(0.1, 12), C.oro, [0, -0.48, 0]);
  s.position.set(...p); s.rotation.set(...r); g.add(s); return s;
}

function tela(w, h, onda, color, seg = 24) {
  const geo = new THREE.BoxGeometry(w, h, 0.05, seg, 8, 1), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { const u = P.getX(i) / w + 0.5; P.setZ(i, P.getZ(i) + Math.sin(u * 5.5) * onda * u); P.setY(i, P.getY(i) - u * u * 0.12); }
  geo.computeVertexNormals(); return new THREE.Mesh(geo, M(color));
}
function bandera() {
  const g = new THREE.Group();
  pon(g, cil(0.07, 0.09, 4.4, 14), C.madera, [-1.45, -0.7, 0]); pon(g, bola(0.16, 16), C.oro, [-1.45, 1.55, 0]);
  const t = tela(2.7, 1.8, 0.2, C.navy); t.position.set(-0.05, 0.5, 0); g.add(t);
  for (const s of [-1, 1]) { const c = calavera(false); c.scale.set(0.4, 0.4, 0.13 * s); c.scale.z = 0.13; c.rotation.y = s > 0 ? 0 : Math.PI; c.position.set(-0.05, 0.55, s * 0.12 + 0.03); g.add(c); }
  for (const s of [-1, 1]) sable(g, [-0.05 - s * 0.55, -0.1, 0.13], [0, 0, -s * 0.85]).scale.set(0.72 * s, 0.72, 0.8);
  return g;
}

function mapa() {
  const g = new THREE.Group(), P = M(C.papel);
  const geo = new THREE.BoxGeometry(2.3, 1.6, 0.05, 20, 1, 1), q = geo.attributes.position;
  for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + Math.cos(q.getX(i) * 1.6) * 0.1); geo.computeVertexNormals(); pon(g, geo, P);
  for (const s of [-1, 1]) { pon(g, cil(0.17, 0.17, 1.72, 20), C.clara, [s * 1.2, 0, 0]); for (const y of [-0.9, 0.9]) pon(g, bola(0.13, 14), C.oro, [s * 1.2, y, 0]); }
  const isla = new THREE.Shape(); isla.absellipse(0, 0, 0.52, 0.3, 0, Math.PI * 2); pon(g, saca(isla, 0.02, 0.01), C.hoja, [0.42, 0.22, 0.13]); const isla2 = new THREE.Shape(); isla2.absellipse(0, 0, 0.26, 0.17, 0, Math.PI * 2); pon(g, saca(isla2, 0.02, 0.01), C.hoja, [-0.62, 0.42, 0.11]);
  [[-0.85, -0.45], [-0.68, -0.32], [-0.5, -0.36], [-0.32, -0.44], [-0.13, -0.38], [0.05, -0.22], [0.2, -0.05]].forEach(([x, y], i) => pon(g, caja(0.12, 0.05, 0.03, 0.012), C.oscura, [x, y, 0.15], [0, 0, [0.6, 0.2, -0.3, -0.1, 0.5, 0.75, 0.75][i]]));
  for (const s of [-1, 1]) pon(g, caja(0.36, 0.09, 0.04, 0.02), C.rojo, [0.42, 0.2, 0.18], [0, 0, s * 0.8]);
  pon(g, engranaje(0.17, 8, 0.03), C.oroViejo, [0.82, -0.45, 0.13]);
  return g;
}

function catalejo() {
  const g = new THREE.Group(), oro = M(C.oro, { metal: 1 });
  pon(g, cil(0.44, 0.4, 1.3, 28), C.madera, [0, 1, 0]); pon(g, cil(0.34, 0.31, 1.1, 28), C.oscura, [0, -0.1, 0]); pon(g, cil(0.26, 0.24, 1, 28), C.madera, [0, -1.05, 0]);
  for (const [y, r] of [[1.62, 0.5], [0.36, 0.46], [-0.62, 0.37], [-1.55, 0.33]]) pon(g, new THREE.TorusGeometry(r - 0.06, 0.09, 12, 30), oro, [0, y, 0], [Math.PI / 2, 0, 0]);
  pon(g, bola(0.42), M('#9beaff', { luz: 0.4 }), [0, 1.58, 0], [0, 0, 0], [1, 0.25, 1]);
  return g;
}

function botella() {
  const g = new THREE.Group();
  pon(g, torno([[0, 0], [0.55, 0], [0.62, 0.1], [0.62, 1.3], [0.5, 1.62], [0.24, 1.9], [0.22, 2.35], [0.29, 2.38], [0.29, 2.5], [0.17, 2.5]], 32), M('#4fd68a', { vidrio: 0.55, doble: true }));
  pon(g, cil(0.17, 0.2, 0.34, 16), C.clara, [0, 2.6, 0]); pon(g, cil(0.2, 0.2, 1.05, 18), C.papel, [0.02, 0.78, 0], [0, 0, 0.24]); pon(g, new THREE.TorusGeometry(0.21, 0.05, 8, 20), C.rojo, [0.02, 0.8, 0], [Math.PI / 2, 0.24, 0]);
  return g;
}

function brujula() {
  const g = new THREE.Group(), oro = M(C.oro, { metal: 1 });
  pon(g, cil(1, 0.92, 0.42, 40), oro); pon(g, cil(0.86, 0.86, 0.06, 40), C.hueso, [0, 0.21, 0]); pon(g, new THREE.TorusGeometry(0.94, 0.08, 12, 44), C.oroViejo, [0, 0.21, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; pon(g, caja(i % 2 ? 0.05 : 0.09, 0.03, i % 2 ? 0.1 : 0.2, 0.01), C.navy, [Math.sin(a) * 0.7, 0.25, Math.cos(a) * 0.7], [0, a, 0]); }
  const punta = forma([[0, 0.6], [-0.15, 0], [0.15, 0]]); pon(g, saca(punta, 0.05, 0.015), C.rojo, [0, 0.3, 0], [-Math.PI / 2, 0, 0.6]); pon(g, saca(punta, 0.05, 0.015), C.navy, [0, 0.3, 0], [-Math.PI / 2, 0, 0.6 + Math.PI]); pon(g, bola(0.1, 14), oro, [0, 0.33, 0]);
  const t = new THREE.Group(); t.position.set(0, 0.24, -0.96); t.rotation.x = -1.9; pon(t, cil(0.98, 1, 0.14, 40), oro, [0, 0, 0.96]); pon(t, engranaje(0.5, 10, 0.06), C.oroViejo, [0, 0.09, 0.96], [Math.PI / 2, 0, 0]); g.add(t);
  pon(g, new THREE.TorusGeometry(0.2, 0.06, 10, 24), oro, [0, 0, 1.12], [Math.PI / 2, 0, 0]);
  return g;
}

function bomba() {
  const g = new THREE.Group();
  pon(g, bola(1, 36), '#2b3247'); pon(g, cil(0.3, 0.36, 0.3, 22), C.hierro, [0, 1.02, 0]);
  pon(g, tubo([[0, 1.1, 0], [0.02, 1.45, 0], [0.24, 1.68, 0.05], [0.5, 1.6, 0.05]], 0.06, 24, 8), C.clara);
  pon(g, new THREE.IcosahedronGeometry(0.17, 0), M('#ff8a1e', { luz: 2 }), [0.55, 1.6, 0.05]); pon(g, new THREE.IcosahedronGeometry(0.1, 0), M('#fff2a8', { luz: 2.5 }), [0.56, 1.66, 0.12]);
  const c = calavera(false); c.scale.set(0.42, 0.42, 0.16); c.position.set(0, -0.04, 0.93); g.add(c);
  return g;
}

function doblon() {
  const g = new THREE.Group(), oro = M(C.oro, { metal: 1 });
  pon(g, cil(1, 1, 0.2, 48), oro, [0, 0, 0], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) { pon(g, new THREE.TorusGeometry(0.9, 0.09, 12, 48), C.oroViejo, [0, 0, s * 0.1]); pon(g, saca(rayo(), 0.08, 0.03), C.oroViejo, [0, 0, s * 0.12], [0, 0, 0], 1.1); }
  for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; pon(g, bola(0.04, 8), oro, [Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0.1]); }
  return g;
}

export function palma(alto = 4, semilla = 5) {
  const g = new THREE.Group(), azar = dado(semilla * 991), dobla = 0.5 + azar() * 0.6, N = 14, P = [];
  // el tronco: una curva con sus anillos
  for (let i = 0; i <= N; i++) { const t = i / N; P.push(V(dobla * t * t * 1.6, t * alto, 0)); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 60, 1, 12), q = geo.attributes.position, eje = new THREE.CatmullRomCurve3(P), c = new THREE.Vector3();
  for (let i = 0; i < q.count; i++) { const t = Math.floor(i / 13) / 60; eje.getPointAt(Math.min(1, t), c); const r = (0.23 - 0.1 * t + 0.1 * Math.exp(-t * 14)) * (1 + 0.09 * (((t * alto * 3.2) % 1) - 0.5)); q.setXYZ(i, c.x + (q.getX(i) - c.x) * r, c.y + (q.getY(i) - c.y) * r, c.z + (q.getZ(i) - c.z) * r); }
  geo.computeVertexNormals(); pon(g, geo, '#9a7a56');
  // las pencas: un nervio que cae y hojuelas a los dos lados, todo en una malla
  const top = [dobla * 1.6, alto, 0];
  for (let f = 0; f < 13; f++) {
    const pos = [], idx = [], cae = 0.55 + azar() * 0.75, sube = 0.3 + azar() * 0.5 - (f % 3) * 0.22, L = 2.1 + azar() * 0.5, M2 = 26, en = (t) => [t * L * (1 - 0.12 * t * cae), Math.sin(t * 2.2) * sube - t * t * cae * 1.35];
    for (let i = 1; i <= M2; i++) for (const s of [-1, 1]) { const t = i / M2, [x, y] = en(t), w = 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) + 0.06, k = pos.length / 3, a = 0.035; pos.push(x - a, y, 0, x + a, y, 0, x + 0.3 * w + t * 0.12, y - w * (0.42 + 0.25 * azar()), s * w); idx.push(k, k + 1, k + 2); }
    for (let i = 0; i < 10; i++) { const [x, y] = en(i / 10), [x2, y2] = en((i + 1) / 10), k = pos.length / 3; pos.push(x, y, -0.03, x, y, 0.03, x2, y2, -0.025, x2, y2, 0.025); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals();
    pon(g, h, M(['#3c8f4e', '#2f7a45', '#5aa850'][f % 3], { doble: true }), top, [0, (f / 13) * 6.28 * 1.6 + azar() * 0.4, 0]);
  }
  for (const [a, b] of [[0.18, 0.1], [-0.12, 0.18], [0.02, -0.2]]) pon(g, bola(0.16, 16), C.oscura, [top[0] + a, alto - 0.16, b]);
  return g;
}

export function roca(semilla = 3, color = '#7d8598') {
  const geo = new THREE.IcosahedronGeometry(1, 3), P = geo.attributes.position, d = new Map(), azar = dado(semilla * 7919);
  for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((n) => n.toFixed(3)).join(); if (!d.has(k)) d.set(k, 0.8 + azar() * 0.34); const f = d.get(k); P.setXYZ(i, P.getX(i) * f, P.getY(i) * f * 0.8, P.getZ(i) * f); }
  geo.computeVertexNormals(); const g = new THREE.Group(); pon(g, geo, color); return g;
}

function isla() {
  const g = new THREE.Group();
  pon(g, bola(1.7, 36), C.arena, [0, -0.35, 0], [0, 0, 0], [1, 0.42, 0.9]); pon(g, bola(1.1, 28), C.hoja, [-0.35, 0, -0.25], [0, 0, 0], [1, 0.6, 0.9]);
  const p = palma(2.1, 4); p.scale.setScalar(0.78); p.position.set(0.55, 0.2, 0.1); g.add(p); const p2 = palma(1.7, 9); p2.scale.setScalar(0.62); p2.rotation.y = 2.4; p2.position.set(-0.75, 0.5, -0.1); g.add(p2);
  const c = cofre(); c.scale.setScalar(0.24); c.position.set(0.05, 0.27, 0.95); c.rotation.y = 0.3; g.add(c); const r = roca(5); r.scale.setScalar(0.34); r.position.set(-1.05, 0.12, 0.7); g.add(r);
  const base = new THREE.Shape(); base.absellipse(0, 0, 2.15, 1.95, 0, Math.PI * 2); pon(g, saca(base, 0.12, 0.06), M('#38c6e8'), [0, -0.5, 0], [Math.PI / 2, 0, 0]);
  return g;
}

/** Vela inflada por el viento. */
function vela(w, h, panza, m) {
  const geo = new THREE.BoxGeometry(w, h, 0.05, 16, 12, 1), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { const u = (P.getX(i) / w) * 2, v = (P.getY(i) / h) * 2, k = (1 - u * u) * (1 - v * v * 0.8); P.setZ(i, P.getZ(i) + panza * k); P.setX(i, P.getX(i) * (1 - 0.1 * (v + 1) * 0.5)); if (v < -0.9) P.setY(i, P.getY(i) + 0.12 * h * (1 - u * u)); }
  geo.computeVertexNormals(); return new THREE.Mesh(geo, m);
}
/** El casco: cortes de proa a popa unidos. */
function casco(L, A, H, m) {
  const N = 26, K = 14, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = (t - 0.5) * L, ancho = A * (t < 0.12 ? 0.72 + t * 2.2 : Math.pow(Math.max(0, 1 - Math.pow((t - 0.12) / 0.88, 2.6)), 0.6)), sube = H * (0.55 * Math.pow(Math.abs(t - 0.42) * 1.7, 2.2)), quilla = -H * (1 - Math.pow(Math.abs(t - 0.45) * 1.75, 4) * 0.55);
    for (let j = 0; j <= K; j++) { const a = (j / K) * Math.PI, c = Math.cos(a), s = Math.sin(a), y = (1 - Math.pow(s, 0.8)) * (sube - quilla) + quilla; pos.push(x + (t > 0.9 ? s * -0.25 : 0), y, Math.sign(c) * Math.pow(Math.abs(c), 0.55) * ancho * (0.72 + 0.28 * (y - quilla) / (sube - quilla))); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  for (let j = 1; j < K; j++) idx.push(0, j + 1, j); // la popa, tapada
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return new THREE.Mesh(g, m);
}
export function barco({ velaColor = C.tela, cascoColor = C.madera } = {}) {
  const g = new THREE.Group(), oro = M(C.oro, { metal: 1 }), v = M(velaColor, { doble: true });
  g.add(casco(4.6, 0.95, 1.15, M(cascoColor, { doble: true })));
  const faja = casco(4.68, 0.985, 1.1, M(C.rojo, { doble: true })); faja.scale.set(1, 0.2, 1); faja.position.y = 0.06; g.add(faja);
  pon(g, caja(3.7, 0.08, 1.5, 0.03), C.clara, [-0.2, -0.05, 0], [0, 0, 0]);
  // castillo de popa
  pon(g, caja(1.15, 0.85, 1.6, 0.08), C.oscura, [-1.85, 0.42, 0]); pon(g, caja(1.35, 0.12, 1.82, 0.05), oro, [-1.85, 0.88, 0]); for (const z of [-0.45, 0, 0.45]) pon(g, caja(0.05, 0.34, 0.28, 0.02), M('#ffe27a', { luz: 1 }), [-2.45, 0.45, z]);
  pon(g, cil(0.13, 0.13, 0.3, 12), M('#ffd34d', { luz: 1.4 }), [-2.45, 1.2, 0]); pon(g, new THREE.ConeGeometry(0.2, 0.18, 12), oro, [-2.45, 1.42, 0]);
  for (const s of [-1, 1]) for (const x of [-0.95, -0.25, 0.45, 1.1]) { pon(g, cil(0.1, 0.12, 0.34, 14), C.negro, [x, -0.28, s * 0.93], [Math.PI / 2, 0, 0]); pon(g, caja(0.34, 0.32, 0.06, 0.04), oro, [x, -0.28, s * 0.85]); }
  // tablazón: cintas que siguen el casco
  for (const [y, k] of [[-0.18, 0.985], [-0.42, 0.95], [-0.66, 0.86]]) { const c = casco(4.6, 0.965, 1.15, M(C.oscura, { doble: true })); c.scale.set(1.004, 0.035, 1.012 * k); c.position.y = y; g.add(c); }
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) pon(g, cil(0.018, 0.018, 0.2, 6), C.clara, [-1.15 + i * 0.24, 0.12 + Math.max(0, i - 7) * 0.035, s * 0.86 * (1 - Math.max(0, i - 7) * 0.055)]);
  // jarcias
  const soga = (a, b) => pon(g, new THREE.TubeGeometry(new THREE.LineCurve3(V(...a), V(...b)), 1, 0.012, 5), C.oscura);
  for (const [x, h] of [[0.75, 3.1], [-0.6, 3.7]]) for (const s of [-1, 1]) { for (const d of [-0.34, -0.12, 0.12, 0.34]) soga([x + d, 0.1, s * 0.88], [x, h * 0.56, s * 0.12]); for (let i = 1; i < 7; i++) { const t = i / 7.5, e = 0.34 * (1 - t), y = 0.1 + (h * 0.56 - 0.1) * t, z = s * (0.88 - 0.76 * t); soga([x - e, y, z], [x + e, y, z]); } }
  soga([0.75, 3, 0], [3.1, 1.25, 0]); soga([0.75, 1.75, 0], [2.7, 1, 0]); soga([-0.6, 3.6, 0], [0.75, 3, 0]); soga([-0.6, 3.6, 0], [-2.4, 0.95, 0]);
  // foque
  { const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([0.95, 2.6, 0, 1.1, 0.95, 0.12, 2.95, 1.18, 0, 1.55, 1.5, 0.3], 3)); f.setIndex([0, 1, 3, 1, 2, 3, 2, 0, 3]); f.computeVertexNormals(); pon(g, f, v); }
  // palos y velas
  for (const [x, h, k] of [[0.75, 3.1, 0.86], [-0.6, 3.7, 1]]) {
    pon(g, cil(0.07, 0.1, h, 14), C.oscura, [x, h / 2 - 0.1, 0]);
    for (const [y, w, a] of [[h * 0.38, 2.1 * k, 1.25 * k], [h * 0.75, 1.5 * k, 0.9 * k]]) { const m = vela(w, a, 0.42, v); m.position.set(x + 0.08, y, 0); m.rotation.y = Math.PI / 2; g.add(m); pon(g, cil(0.045, 0.045, w * 1.1, 10), C.madera, [x, y + a / 2, 0], [Math.PI / 2, 0, 0]); }
    pon(g, torno([[0.1, 0], [0.26, 0.05], [0.28, 0.25], [0.24, 0.25], [0.2, 0.08]], 18), C.madera, [x, h * 0.56, 0]);
  }
  const e = calavera(false); e.scale.set(0.27, 0.27, 0.07); e.rotation.y = Math.PI / 2; e.position.set(-0.08, 1.42, 0); g.add(e);
  const t = tela(0.95, 0.55, 0.1, C.navy, 12); t.position.set(-1.12, 3.78, 0); t.rotation.y = Math.PI; g.add(t); pon(g, bola(0.09, 12), oro, [-0.6, 3.66, 0]);
  // bauprés con engranaje de mascarón
  pon(g, cil(0.05, 0.09, 1.5, 12), C.oscura, [2.55, 0.92, 0], [0, 0, -1.1]); pon(g, engranaje(0.3, 9, 0.16), oro, [2.42, 0.42, 0], [0, 0, 0]);
  return g;
}

function barrilRon() {
  const g = new THREE.Group(); pon(g, torno([[0, -1], [0.66, -1], [0.82, -0.45], [0.86, 0], [0.82, 0.45], [0.66, 1], [0, 1]], 30), C.madera);
  for (const [y, r] of [[-0.72, 0.76], [-0.3, 0.855], [0.3, 0.855], [0.72, 0.76]]) pon(g, cil(r, r, 0.13, 30), C.hierro, [0, y, 0]);
  const c = calavera(false); c.scale.set(0.32, 0.32, 0.1); c.position.set(0, 0, 0.83); g.add(c); pon(g, cil(0.12, 0.1, 0.2, 14), C.clara, [0.3, 1.03, 0.2]);
  return g;
}

/** id → { nombre, color (lo de adentro al cortarla), crea, nota }. Un id no se cambia: va en las mesas. */
export const PIRATAS = {
  'pi-cofre': { nombre: 'Cofre del tesoro', color: '#ffc928', crea: cofre, nota: 'Doblones, gemas y cerradura de engranaje' },
  'pi-centella': { nombre: 'La Centella', color: '#7fe9ff', crea: centella, nota: 'La hoja de la casa: larga, con guarda de engranaje' },
  'pi-calavera': { nombre: 'Calavera', color: '#ff5a3c', crea: () => calavera(true), nota: 'Pañuelo rojo y un ojo que todavía mira' },
  'pi-barco': { nombre: 'Barco pirata', color: '#ffb04a', crea: () => barco(), nota: 'Dos palos, ocho cañones y mucho viento' },
  'pi-timon': { nombre: 'Timón', color: '#ffb04a', crea: timon, nota: 'Ocho brazos y el rayo en el centro' },
  'pi-ancla': { nombre: 'Ancla', color: '#7fe9ff', crea: ancla, nota: 'Con su soga enredada' },
  'pi-bandera': { nombre: 'Bandera negra', color: '#00ddff', crea: bandera, nota: 'La calavera del engranaje, con dos sables' },
  'pi-bomba': { nombre: 'Bomba', color: '#ff8a1e', crea: bomba, nota: 'La mecha ya está prendida' },
  'pi-barril': { nombre: 'Barril de ron', color: '#ffb04a', crea: barrilRon, nota: 'Pesa más de lo que parece' },
  'pi-mapa': { nombre: 'Mapa del tesoro', color: '#ff5a3c', crea: mapa, nota: 'La X está donde está' },
  'pi-catalejo': { nombre: 'Catalejo', color: '#7fe9ff', crea: catalejo, nota: 'Tierra a la vista' },
  'pi-brujula': { nombre: 'Brújula', color: '#ff5a3c', crea: brujula, nota: 'No siempre apunta al norte' },
  'pi-botella': { nombre: 'Mensaje en botella', color: '#4fd68a', crea: botella, nota: 'Alguien pide auxilio' },
  'pi-doblon': { nombre: 'Doblón', color: '#ffc928', crea: doblon, nota: 'Con el rayo de la casa' },
  'pi-isla': { nombre: 'Isla del tesoro', color: '#ffd98c', crea: isla, nota: 'Dos palmas y un cofre' },
};
