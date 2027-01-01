// ==========================================
// MODO GOMA: el brazo que se estira hasta la pieza, pega y vuelve de latigazo.
// Sin cámara sale un brazo 3D (puño esculpido en herramientas/blender/esculpe.py).
// Con «Tu cuarto de fondo» se estira TU brazo: los píxeles de tu mano y tu antebrazo en el video.
// ==========================================
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { world } from '../core/instance.js';
import { byId, cantazo } from '../core/world.js';
import { bus, pushLog } from '../core/store.js';
import { tracker } from '../core/handTracker.js';
import { alCuerpo, cuerpo, manoDeCuerpo } from '../core/cuerpo.js';
import { handFromLabel } from '../core/gestures.js';
import { toonifica } from './toon.js';

const PUNO = `${import.meta.env?.BASE_URL ?? './'}modelos/puno.glb`;
const IDA = 0.15, PEGA = 0.07, VUELVE = 0.34; // segundos
let cola = [], turno = 0, espejo = false; // espejo: hay cámara y el cuarto de fondo está puesto
export const conEspejo = (v) => { espejo = v; };

/** Pide un golpe a una pieza. `fuerza` 3 o más es el puño gigante. */
export function pega(id, fuerza = 1, cuando = 0, extra = {}) { const e = byId(world, id); if (e?.kind === 'fruit') cola.push({ id, fuerza, t: world.time + cuando, ...extra }); }
/** De abajo hacia arriba. */
export function gancho(id) { const e = byId(world, id); if (!e) return { ok: false, log: 'No hay a qué darle' }; pega(id, 1.5, 0, { sube: true }); return { ok: true, log: 'Gancho' }; }
export function rafaga() {
  const P = world.targets.length ? world.targets : world.entities.filter((e) => e.kind === 'fruit').map((e) => e.id);
  if (!P.length) return { ok: false, log: 'No hay a qué darle' };
  for (let i = 0; i < 16; i++) pega(P[i % P.length], 0.7, i * 0.085);
  return { ok: true, log: 'Aguacero de cantazos' };
}
export function mayor() {
  const P = world.targets.length ? world.targets : world.entities.filter((e) => e.kind === 'fruit').map((e) => e.id);
  if (!P.length) return { ok: false, log: 'No hay a qué darle' };
  const c = P.map((id) => byId(world, id)).filter(Boolean).sort((a, b) => a.pos.length() - b.pos.length())[0];
  cola.push({ id: c.id, fuerza: 3.4, t: world.time, todos: P });
  return { ok: true, log: 'Cantazo Mayor' };
}

const SUBE = new THREE.Vector3(0, 1, -0.25);
const suave = (x) => 1 - (1 - x) ** 3;
/** De 0 (en el hombro) a 1 (en la pieza): sale disparado, se clava, y vuelve pasándose un poco. */
function alcance(t, k) {
  const ida = IDA * k, vuelve = VUELVE * k;
  if (t < 0) return 0;
  if (t < ida) return (t / ida) ** 1.7;
  if (t < ida + PEGA) return 1 + 0.05 * Math.sin(((t - ida) / PEGA) * Math.PI);
  const u = Math.min(1, (t - ida - PEGA) / vuelve);
  return Math.max(0, Math.cos(u * Math.PI * 0.5) ** 2 * (1 - 0.12 * Math.sin(u * 16) * (1 - u)));
}

// ---------- el tubo de carne: anillos que se recalculan; largo y flaco, corto y gordo ----------
const ANILLOS = 44, LADOS = 18;
function carne() {
  const g = new THREE.BufferGeometry(), n = (ANILLOS + 1) * (LADOS + 1), idx = [];
  for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage));
  for (let i = 0; i < ANILLOS; i++) for (let j = 0; j < LADOS; j++) { const a = i * (LADOS + 1) + j, b = a + LADOS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } // hacia afuera: al revés, el contorno claro pinta el brazo entero
  g.setIndex(idx); return g;
}
const PIEL = new THREE.Color('#a86a42'), SOMBRA = new THREE.Color('#6e3c24'), MANGA = new THREE.Color('#1b2f55'), RIBETE = new THREE.Color('#e0a83a');

function Uno({ lado }) {
  const { scene } = useGLTF(PUNO), { camera } = useThree();
  const raiz = useRef(), mano = useRef(), estado = useRef(null);
  const puno = useMemo(() => toonifica(scene.clone(true)), [scene]);
  const tubo = useMemo(() => toonifica(new THREE.Mesh(carne(), new THREE.MeshStandardMaterial({ vertexColors: true }))), []);
  useEffect(() => { [puno, tubo].forEach((o) => o.traverse((c) => { c.frustumCulled = false; if (c.isMesh) c.castShadow = true; })); return () => { tubo.geometry.dispose(); tubo.material.dispose(); }; }, [puno, tubo]);
  const v = useMemo(() => ({ A: new THREE.Vector3(), B: new THREE.Vector3(), C: new THREE.Vector3(), D: new THREE.Vector3(), T: new THREE.Vector3(), N: new THREE.Vector3(), Bi: new THREE.Vector3(), P: new THREE.Vector3(), der: new THREE.Vector3(), arr: new THREE.Vector3(), atr: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), meta: new THREE.Vector3(), col: new THREE.Color() }), []);

  useFrame(() => {
    const g = raiz.current;
    if (!estado.current) {
      const i = cola.findIndex((c) => c.t <= world.time);
      const puedo = i >= 0 && world.modo === 'goma' && (turno % 2 === lado) && !(espejo && manoViva());
      if (puedo) { const c = cola.splice(i, 1)[0]; turno++; estado.current = { ...c, t0: world.time, dado: false, k: c.fuerza > 2 ? 1.9 : c.fuerza < 1 ? 0.62 : 1 }; }
    }
    const s = estado.current; g.visible = !!s; if (!s) return;
    const e = byId(world, s.id), t = world.time - s.t0, x = alcance(t, s.k), grande = s.fuerza > 2 ? 1 + 2.1 * suave(Math.min(1, t / (IDA * s.k))) * (t > IDA * s.k + PEGA ? Math.max(0, 1 - (t - IDA * s.k - PEGA) / (VUELVE * s.k)) : 1) : 1;
    camera.matrixWorld.extractBasis(v.der, v.arr, v.atr);
    const L = lado ? -1 : 1, R = 0.66 * (0.85 + 0.15 * grande);
    // el hombro queda fuera de cuadro, abajo y a un lado
    v.A.copy(camera.position).addScaledVector(v.der, L * 4.6).addScaledVector(v.arr, -4.1).addScaledVector(v.atr, -5.5);
    if (e) v.meta.copy(e.pos); v.D.copy(v.meta).sub(v.A); const dir = v.D.clone().normalize();
    v.B.copy(v.meta).addScaledVector(dir, -(e?.size ?? 1.5) * 0.72 - 2.75 * grande); v.B.lerpVectors(v.A, v.B, x);
    if (!s.dado && t >= IDA * s.k) {
      s.dado = true;
      const F = s.todos ?? [s.id]; F.forEach((id, i) => { const p = byId(world, id); if (!p) return; const r = cantazo(world, id, i ? p.pos.clone().sub(v.meta).normalize().multiplyScalar(0.6).add(dir) : s.sube ? SUBE : dir, i ? s.fuerza * 0.6 : s.fuerza, i > 0); if (!i && r.log) pushLog(r.log); });
    }
    if (t > IDA * s.k + PEGA + VUELVE * s.k) { estado.current = null; g.visible = false; return; }

    // curva con comba y una onda que corre por el brazo al volver
    const largo = v.A.distanceTo(v.B), flaco = Math.max(0.42, Math.min(1.25, Math.sqrt(7 / Math.max(2, largo)))), vuelta = Math.max(0, t - IDA * s.k - PEGA), onda = Math.exp(-vuelta * 7) * Math.min(1, vuelta * 14) * 0.9;
    const punto = (u, o) => { const c = Math.sin(u * Math.PI); return o.lerpVectors(v.A, v.B, u).addScaledVector(v.arr, c * (0.5 - largo * 0.018) + c * onda * Math.sin(u * 11 - vuelta * 48)).addScaledVector(v.der, L * c * 0.55 + c * onda * 0.5 * Math.cos(u * 9 - vuelta * 40)); };
    const P = tubo.geometry.attributes.position, N = tubo.geometry.attributes.normal, C = tubo.geometry.attributes.color, bola = Math.min(1, t / (IDA * s.k)), muneca = 0.232 * 1.95 * grande;
    for (let i = 0; i <= ANILLOS; i++) {
      const u = i / ANILLOS; punto(u, v.P); punto(Math.min(1, u + 0.02), v.T); if (u > 0.98) { punto(u - 0.02, v.C); v.T.copy(v.P).sub(v.C); } else v.T.sub(v.P); v.T.normalize();
      v.N.copy(v.arr).addScaledVector(v.T, -v.arr.dot(v.T)).normalize(); v.Bi.crossVectors(v.T, v.N);
      const manga = u < 0.2, m = 0.19 * Math.exp(-(((u - 0.42) / 0.16) ** 2)) - 0.05 * Math.exp(-(((u - 0.62) / 0.08) ** 2)), bulto = 0.3 * Math.exp(-(((u - bola) / 0.07) ** 2)) * (t < IDA * s.k ? 1 : 0); // músculo, y la fuerza que viaja hacia el puño
      let r = R * (manga ? 1.22 + 0.05 * Math.sin(u * 160) : THREE.MathUtils.lerp(1.0, 0.72, u) + m + bulto) * (manga ? 1 : flaco) * (1 + (grande - 1) * u * 0.8);
      r = THREE.MathUtils.lerp(r, muneca, THREE.MathUtils.smoothstep(u, 0.66, 0.97)); // llega a la muñeca con su mismo grueso y se mete bajo la venda
      v.col.copy(manga ? (u > 0.175 ? RIBETE : MANGA) : PIEL);
      for (let j = 0; j <= LADOS; j++) { const a = (j / LADOS) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), k = i * (LADOS + 1) + j, nx = v.N.x * c + v.Bi.x * d, ny = v.N.y * c + v.Bi.y * d, nz = v.N.z * c + v.Bi.z * d;
        const vena = !manga ? 0.02 * Math.max(0, Math.cos(a * 2 + u * 7)) : 0; P.setXYZ(k, v.P.x + nx * r * (1 + vena), v.P.y + ny * r * (1 + vena), v.P.z + nz * r * (1 + vena)); N.setXYZ(k, nx, ny, nz); const q = !manga ? 0.5 + 0.5 * Math.sin(a * 3 + u * 5) : 0; C.setXYZ(k, v.col.r + (SOMBRA.r - v.col.r) * q * 0.3, v.col.g + (SOMBRA.g - v.col.g) * q * 0.3, v.col.b + (SOMBRA.b - v.col.b) * q * 0.3); }
    }
    P.needsUpdate = N.needsUpdate = C.needsUpdate = true;
    // el puño mira hacia donde llega el brazo, y se achata al clavarse
    punto(0.97, v.C); v.T.copy(v.B).sub(v.C).normalize(); v.N.copy(v.arr).addScaledVector(v.T, -v.arr.dot(v.T)).normalize(); v.Bi.crossVectors(v.N, v.T);
    const golpe = s.dado && vuelta === 0 ? 0.78 : 1, z = 1.95 * (0.9 + 0.1 * flaco) * grande;
    mano.current.quaternion.setFromRotationMatrix(v.m.makeBasis(v.Bi, v.N, v.T)); mano.current.position.copy(v.B).addScaledVector(v.T, z * 1.0); mano.current.scale.set(z * (lado ? -1 : 1) * (2 - golpe), z * (2 - golpe), z * golpe);
  });
  return <group ref={raiz} visible={false}><primitive object={tubo} /><group ref={mano}><primitive object={puno} /></group></group>;
}

// ==========================================
// TU BRAZO: una cinta con el video. La mano se recorta con sus 21 puntos y el antebrazo se estira.
// ==========================================
const HUESOS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
/** La mano que se ve ahora mismo, prefiriendo la que pidan; coordenadas de la imagen. */
function manoViva(cual) {
  if (cuerpo.vivo) { const a = cual === 'left' ? 0 : 1; return manoDeCuerpo(a) ?? manoDeCuerpo(1 - a); }
  const r = tracker.latest.result; if (!r?.landmarks?.length || performance.now() - tracker.latest.stamp > 400) return null;
  const i = r.landmarks.findIndex((_, k) => handFromLabel((r.handedness ?? r.handednesses)?.[k]?.[0]?.categoryName) === cual); return r.landmarks[i < 0 ? 0 : i];
}
const TIRAS = 40;
function TuBrazo() {
  const { camera, size, controls } = useThree(), ref = useRef(), tapa = useRef(), estado = useRef(null);
  const placa = useMemo(() => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, t, n: 0, lista: false }; }, []);
  const video = useMemo(() => { const t = new THREE.VideoTexture(tracker.video); t.colorSpace = THREE.SRGBColorSpace; return t; }, []);
  const H = useMemo(() => Array.from({ length: 21 }, () => new THREE.Vector2()), []);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(), n = (TIRAS + 1) * 2, i = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('zona', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('eje', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('cuanto', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, k) => Math.floor(k / 2) / TIRAS), 1)); for (let k = 0; k < TIRAS; k++) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(i); return g; }, []);
  // distancia a los huesos de la mano, en la imagen: es el recorte, sin otro modelo de IA
  const DIST = `uniform vec2 H[21]; uniform float asp, lar, fija; float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p-a, d = b-a; return length(q-d*clamp(dot(q,d)/max(dot(d,d),1e-6),0.,1.)); }
    float mano(vec2 p){ p.x *= asp; float m = 9.; ${HUESOS.map(([a, b]) => `m = min(m, seg(p, H[${a}]*vec2(asp,1.), H[${b}]*vec2(asp,1.)));`).join(' ')} float palma = min(seg(p,(H[0]+H[5])*.5*vec2(asp,1.),(H[5]+H[17])*.5*vec2(asp,1.)), seg(p,(H[0]+H[9])*.5*vec2(asp,1.),H[13]*vec2(asp,1.))); return min(m, palma-lar*.12); }`;
  const u = useMemo(() => ({ v: { value: video }, H: { value: H }, asp: { value: 4 / 3 }, lar: { value: 0.2 }, fija: { value: 1 } }), [video, H]);
  const uT = useMemo(() => ({ v: { value: placa.t }, H: { value: H }, asp: u.asp, lar: u.lar, fija: u.fija, A: { value: new THREE.Vector4() } }), [placa, H, u]);
  useEffect(() => () => { video.dispose(); placa.t.dispose(); geo.dispose(); }, [video, placa, geo]);
  const ray = useMemo(() => new THREE.Raycaster(), []), plano = useMemo(() => new THREE.Plane(), []), nd = useMemo(() => new THREE.Vector2(), []);

  /** De la imagen de la cámara al mundo, con el mismo recorte en espejo que lleva el fondo (Real, en Lugar.jsx). */
  const alMundo = (x, y, o) => {
    const V = tracker.video, a = (V.videoWidth || 4) / (V.videoHeight || 3) / (size.width / size.height);
    const rx = a > 1 ? 1 / a : 1, ry = a > 1 ? 1 : a, sx = (0.5 - x) / rx + 0.5, sy = (0.5 - y) / ry + 0.5; // espejo en x
    nd.set(sx * 2 - 1, sy * 2 - 1);
    ray.setFromCamera(nd, camera); return ray.ray.intersectPlane(plano, o);
  };
  useEffect(() => alCuerpo(() => { placa.lista = false; }), [placa]);
  useFrame(() => {
    const V = tracker.video, m = ref.current, tp = tapa.current; m.visible = tp.visible = false;
    if (!espejo || V.readyState < 2) return;
    const W = V.videoWidth, Hh = V.videoHeight; u.asp.value = W / Hh;
    // el cuarto sin tu mano: se va guardando lo que queda fuera de ella, para taparla cuando salga volando
    if (++placa.n % 5 === 0 || !placa.lista) {
      const g = placa.c.getContext('2d'), M = cuerpo.vivo ? [manoDeCuerpo(0), manoDeCuerpo(1)].filter(Boolean) : tracker.latest.result?.landmarks ?? [];
      if (!placa.lista) { g.drawImage(V, 0, 0, 320, 240); for (const L of M) { const r = Math.hypot((L[9].x - L[0].x) * 320, (L[9].y - L[0].y) * 240) * 1.7, cx = L[9].x * 320, cy = L[9].y * 240; g.save(); g.filter = 'blur(2px)'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.drawImage(V, 0, r * 2, 320, 240); g.restore(); } }
      g.save(); g.beginPath(); g.rect(0, 0, 320, 240);
      for (const L of M) { const r = Math.hypot((L[9].x - L[0].x) * 320, (L[9].y - L[0].y) * 240), cx = L[9].x * 320, cy = L[9].y * 240; g.moveTo(cx + r * 2, cy); g.arc(cx, cy, r * 2, 0, 7, true); const bx = L[0].x * 320 - (L[9].x - L[0].x) * 320 * 1.6, by = L[0].y * 240 - (L[9].y - L[0].y) * 240 * 1.6; g.moveTo(bx + r * 1.3, by); g.arc(bx, by, r * 1.3, 0, 7, true); }
      g.clip('evenodd'); g.drawImage(V, 0, 0, 320, 240); g.restore(); placa.t.needsUpdate = true; placa.lista = true;
    }
    if (!estado.current) { const i = cola.findIndex((c) => c.t <= world.time); if (i < 0 || world.modo !== 'goma' || !manoViva()) return; const c = cola.splice(i, 1)[0]; estado.current = { ...c, t0: world.time, dado: false, k: c.fuerza > 2 ? 1.9 : c.fuerza < 1 ? 0.62 : 1.15, mano: c.mano ?? (turno++ % 2 ? 'left' : 'right') }; }
    const s = estado.current, L = manoViva(s.mano); if (!L) { estado.current = null; return; }
    L.forEach((p, i) => H[i].set(p.x, p.y));
    const e = byId(world, s.id), t = world.time - s.t0, x = alcance(t, s.k);
    if (e) s.meta = e.pos.clone();
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir); plano.setFromNormalAndCoplanarPoint(dir.clone().negate(), (controls?.target ?? new THREE.Vector3()).clone().addScaledVector(dir, -5.5)); // delante de las piezas
    // eje de la mano en la imagen, en unidades de alto
    const A = u.asp.value, w = { x: L[0].x, y: L[0].y }, dx = (L[9].x - L[0].x) * A, dy = L[9].y - L[0].y, lar = Math.max(0.05, Math.hypot(dx, dy)), ex = dx / lar, ey = dy / lar; u.lar.value = lar; u.fija.value = cuerpo.vivo ? 0 : 1; const CODO = cuerpo.vivo ? -2.15 : -2.4; // con el cuerpo los dedos son un cálculo: manda el color
    const enImagen = (a, l) => [w.x + (ex * a - ey * l) * lar / A, w.y + (ey * a + ex * l) * lar]; // a: a lo largo; l: a lo ancho
    const mun = (a, l) => { const [ix, iy] = enImagen(a, l); return alMundo(ix, iy, new THREE.Vector3()); };
    const base = mun(CODO, 0), mu = mun(0, 0), pu = mun(1, 0); if (!base || !mu || !pu) return;
    const unidad = mu.distanceTo(pu), grande = 1 + (s.fuerza > 2 ? 2.2 : 0.55) * x, lejos = s.meta.clone().addScaledVector(dir, -(e?.size ?? 1.5) - 0.4);
    const muneca = mu.clone().lerp(lejos, x), d0 = pu.clone().sub(mu).normalize(), d1 = muneca.clone().sub(base).normalize(), eje = d0.clone().lerp(d1, Math.min(1, x * 1.6)).normalize();
    const estira = Math.max(1, base.distanceTo(muneca) / Math.max(0.01, base.distanceTo(mu))), flaco = 1 / Math.sqrt(Math.min(4.5, estira)), vuelta = Math.max(0, t - IDA * s.k - PEGA), onda = Math.exp(-vuelta * 7) * Math.min(1, vuelta * 14) * unidad * 0.9;
    const P = geo.attributes.position, U = geo.attributes.uv, Z = geo.attributes.zona, EJ = geo.attributes.eje, lado = new THREE.Vector3(), c = new THREE.Vector3(), CORTE = 0.6;
    for (let i = 0; i <= TIRAS; i++) {
      const q = i / TIRAS, enMano = q > CORTE, a = enMano ? ((q - CORTE) / (1 - CORTE)) * 2.7 : CODO * (1 - q / CORTE), an = enMano ? 1.35 : 0.6; // manos: media palma y los dedos; antebrazo: más angosto
      if (enMano) { c.copy(muneca).addScaledVector(eje, a * unidad * grande); lado.crossVectors(dir, eje).normalize().multiplyScalar(an * unidad * grande); }
      else { const f = q / CORTE, k = Math.sin(f * Math.PI); c.lerpVectors(base, muneca, f); lado.crossVectors(dir, d1).normalize(); c.addScaledVector(lado, k * onda * Math.sin(f * 10 - vuelta * 46)); lado.multiplyScalar(an * unidad * (THREE.MathUtils.lerp(1, flaco, Math.min(1, k * 1.5)) * (1 - f) + THREE.MathUtils.lerp(flaco, grande, f ** 3) * f)); }
      const [cx, cy] = enImagen(Math.min(a, cuerpo.vivo ? 0.15 : 0.9), 0);
      for (const [j, l] of [[0, -1], [1, 1]]) { EJ.setXY(i * 2 + j, cx, cy); const [ix, iy] = enImagen(a, l * an); P.setXYZ(i * 2 + j, c.x + lado.x * l, c.y + lado.y * l, c.z + lado.z * l); U.setXY(i * 2 + j, ix, iy); Z.setXY(i * 2 + j, enMano ? 1 : 0, l); }
    }
    P.needsUpdate = U.needsUpdate = Z.needsUpdate = EJ.needsUpdate = true; m.visible = x > 0.02 || t < 0.05;
    // tapa la mano que se fue
    tp.visible = x > 0.02; const E = [[0, 0], [1, 0], [0, 1], [1, 1]], TP = tp.geometry.attributes.position, TU = tp.geometry.attributes.uv, o = new THREE.Vector3();
    plano.constant -= 0.02; E.forEach(([ax, ay], i) => { const [ix, iy] = enImagen(ax * 5.4 - 2.6, ay * 3.6 - 1.8); alMundo(ix, iy, o); TP.setXYZ(i, o.x, o.y, o.z); TU.setXY(i, ix, iy); }); TP.needsUpdate = TU.needsUpdate = true;
    if (!s.dado && t >= IDA * s.k) { s.dado = true; (s.todos ?? [s.id]).forEach((id, i) => { const p = byId(world, id); if (p) { const r = cantazo(world, id, i ? p.pos.clone().sub(s.meta).normalize().multiplyScalar(0.6).add(dir) : s.sube ? SUBE : dir, i ? s.fuerza * 0.6 : s.fuerza, i > 0); if (!i && r.log) pushLog(r.log); } }); }
    if (t > IDA * s.k + PEGA + VUELVE * s.k) estado.current = null;
  });
  const vs = 'attribute vec2 zona, eje; attribute float cuanto; varying vec2 z, i, e0; varying float q0; void main(){ z = zona; i = uv; e0 = eje; q0 = cuanto; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
  const COMUN = `varying vec2 z, i, e0; varying float q0; uniform sampler2D v; ${DIST} vec3 foto(vec2 p){ return texture2D(v, vec2(p.x, 1.-p.y)).rgb; }`; // three no pasa solo los videos a lineal: aquí llegan en color de pantalla
  return (
    <>
      <mesh ref={tapa} visible={false} frustumCulled={false} renderOrder={12}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[new Float32Array(12), 3]} /><bufferAttribute attach="attributes-uv" args={[new Float32Array(8), 2]} /><bufferAttribute attach="attributes-zona" args={[new Float32Array(8), 2]} /><bufferAttribute attach="index" args={[new Uint16Array([0, 1, 2, 1, 3, 2]), 1]} /></bufferGeometry>
        <shaderMaterial transparent depthWrite={false} side={THREE.DoubleSide} uniforms={uT} vertexShader={vs}
          fragmentShader={`${COMUN} void main(){ vec2 a = vec2(asp,1.), e = H[0]-(H[9]-H[0])*2.4; float d = min(mano(i)-lar*.34, seg(i*a, H[0]*a, e*a)-lar*.62); gl_FragColor = vec4(foto(i), 1.-smoothstep(-.1*lar, .16*lar, d)); }`} />
      </mesh>
      <mesh ref={ref} geometry={geo} visible={false} frustumCulled={false} renderOrder={13}>
        <shaderMaterial transparent depthWrite={false} depthTest={false} side={THREE.DoubleSide} uniforms={u} vertexShader={vs}
          fragmentShader={`${COMUN} void main(){ float d = mano(i), am = 1.-smoothstep(lar*.17, lar*.25, d), ab = 1.-smoothstep(.72, .95, abs(z.y));
            // lo que no se parece al centro del brazo es ropa o pared: fuera. Se compara el color sin la luz, para que la sombra no lo borre
            vec3 c = foto(i), m = foto(e0); vec3 cc = c/(c.r+c.g+c.b+.05), cm = m/(m.r+m.g+m.b+.05); float dif = length(cc-cm)*2.6 + abs(dot(c-m, vec3(.33)))*.45, igual = 1.-smoothstep(.16, .30, dif);
            float al = max(am*max(igual, fija*(1.-smoothstep(lar*.05, lar*.12, d))), ab*igual*(1.-smoothstep(.0,.06,z.x))*smoothstep(0.,.05,q0)); if(al < .02) discard; gl_FragColor = vec4(pow(c, vec3(2.2))*(1.-.22*smoothstep(.35,.85,abs(z.y))*(1.-z.x)), al); }`} />
      </mesh>
    </>
  );
}

export function Brazo() {
  useEffect(() => bus.on((ev) => { if (ev.type === 'modo' || ev.type === 'reset' || ev.type === 'mesa') cola = []; }), []);
  useFrame(() => { if (cola.length > 40) cola.splice(0, cola.length - 40); });
  return <><Suspense fallback={null}><Uno lado={0} /><Uno lado={1} /></Suspense><TuBrazo /></>;
}

