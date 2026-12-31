// ==========================================
// LOS MODOS NUEVOS: Hilo, Candela, Trinca, Honda y Temporal. Puro: se prueba sin navegador.
// No piden el Remolino. Cada pieza lleva su estado (enredo, fuego, hielo, orbita…) y `pasoPoderes` lo mueve en cada cuadro.
// ==========================================
import * as THREE from 'three';
import { MUNICION } from './modos.js';
import { byId, corta, emit, fail, label, lleno, paga, seCorta } from './world.js';

const t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), ARRIBA = new THREE.Vector3(0, 1, 0), PISO = -5;
const piezas = (world) => world.entities.filter((e) => e.kind === 'fruit');
/** Lo marcado; si no hay nada marcado, todo. */
const blanco = (world) => { const P = piezas(world), M = P.filter((e) => world.targets.includes(e.id)); return M.length ? M : P; };
const una = (world, id) => { const e = byId(world, id); return e?.kind === 'fruit' ? e : null; };
const di = (log) => ({ ok: true, log });
const NADA = 'No hay nada en cubierta';
/** Las piezas que toca un trazo de `a` a `b`, vistas desde la cámara: la profundidad no cuenta. */
export function cruzadas(world, a, b, vista, ancho = 0.8) {
  const d = b.clone().sub(a), l = d.length(); if (l < 0.5) return []; d.divideScalar(l);
  return piezas(world).filter((e) => { const k = THREE.MathUtils.clamp(t1.copy(e.pos).sub(a).dot(d), 0, l); t1.copy(a).addScaledVector(d, k).sub(e.pos); t1.addScaledVector(vista, -t1.dot(vista)); return t1.length() < e.size * ancho; });
}
/** Corta `P` por varios planos, uno tras otro, sin pasarse del tope de pedazos. */
function pica(world, P, normales, tecnica, fuerza = 1) {
  let Q = P.filter(seCorta); if (!Q.length) return 0;
  const n0 = world.entities.length;
  for (const n of normales) { const R = Q.filter(seCorta); if (!R.length || lleno(world, R.length)) break; const antes = new Set(world.entities); corta(world, R, n, null, tecnica); Q = [...Q, ...world.entities.filter((e) => !antes.has(e))]; }
  if (fuerza !== 1) Q.forEach((e) => e.vel.multiplyScalar(fuerza));
  return world.entities.length - n0;
}
/** Un golpe a una pieza congelada la rompe. Devuelve si se rompió. */
function rompe(world, e) {
  if (!e.hielo || world.time - e.hielo.t < 0.35) return false;
  const G = piezas(world).filter((x) => x.lineage === e.lineage && x.hielo); G.forEach((x) => { x.hielo = null; x.fijo = false; });
  pica(world, G, [new THREE.Vector3(0.9, 0.35, 0.2), new THREE.Vector3(-0.3, 0.9, 0.35), new THREE.Vector3(0.2, -0.3, 0.95)], 'Quiebre', 1.7);
  emit(world, 'quiebre', { pos: e.pos.clone(), size: e.size }); paga(world, 300);
  return true;
}
const empuja = (e, dir, f) => { e.goto = null; e.alzada = false; e.vel.addScaledVector(dir, f / Math.max(0.8, e.size * 0.6)); };

// ---------- HILO ----------
export function enreda(world, id) {
  const e = una(world, id); if (!e) return fail(world, 'Toca una pieza');
  if (e.enredo) return aprieta(world, e.lineage);
  e.enredo = { t: world.time }; e.vel.set(0, 0, 0); e.goto = null;
  emit(world, 'enredo', { pos: e.pos.clone(), n: 1 }); paga(world, 40);
  return di(`Enredo: ${label(e)}. Tócala otra vez y aprieta`);
}
export function trasmallo(world) {
  const P = blanco(world).filter((e) => !e.enredo); if (!P.length) return fail(world, piezas(world).length ? 'Ya están todas enredadas' : NADA);
  P.forEach((e, i) => { e.enredo = { t: world.time + i * 0.05 }; e.vel.set(0, 0, 0); e.goto = null; });
  emit(world, 'enredo', { pos: P[0].pos.clone(), n: P.length, red: true }); paga(world, 40 * P.length);
  return di(`Trasmallo: ${P.length} en la red`);
}
export function titere(world) {
  const P = piezas(world).filter((e) => e.enredo); if (!P.length) return fail(world, 'Enreda algo primero');
  const pon = P.some((e) => !e.titere), c = P.reduce((s, e) => s.add(e.pos), new THREE.Vector3()).divideScalar(P.length);
  P.forEach((e) => { e.titere = pon ? { d: e.pos.clone().sub(c).multiplyScalar(0.8), v: new THREE.Vector3(), t: world.time } : null; if (!pon) e.goto = e.home.clone(); });
  emit(world, 'titere', { pon, pos: c }); return di(pon ? 'Títere: mueve la mano y bailan' : 'Títere: suelto');
}
export function aprieta(world, lineage) {
  const P = piezas(world).filter((e) => e.enredo && (!lineage || e.lineage === lineage)); if (!P.length) return fail(world, 'Enreda algo primero');
  P.forEach((e) => { e.enredo = null; e.titere = null; e.fijo = false; });
  const n = pica(world, P, [new THREE.Vector3(0.35, 0.93, 0.1), new THREE.Vector3(0.94, -0.3, 0.15), new THREE.Vector3(-0.2, 0.4, 0.9)], 'Apretón', 0.8);
  emit(world, 'apreton', { pos: P.map((e) => e.pos.clone()) });
  return n ? di(`Apretón: ${n} pedazos nuevos`) : fail(world, 'Ya no da para más cortes');
}
export function latigo(world, a, b, vista) {
  const P = cruzadas(world, a, b, vista).filter(seCorta); emit(world, 'hilazo', { a: a.clone(), b: b.clone() }); if (!P.length) return { ok: false };
  const n = b.clone().sub(a).cross(vista).normalize(); return pica(world, P, [n], 'Hilo Fino') ? di(`Hilo Fino: ${P.length} de una pasada`) : { ok: false };
}

// ---------- CANDELA ----------
const ARDE = 7, SALTA = 1.6; // segundos hasta el carbón, y cuánto tarda en saltar a la de al lado
export function prende(world, e, desde = null) {
  if (!e || e.fuego || e.hielo) { if (e?.hielo) { e.hielo = null; e.fijo = false; } else if (e?.fuego) e.fuego.fuerza = Math.min(2, e.fuego.fuerza + 0.4); return false; }
  if (e.enredo) { e.enredo = null; e.titere = null; } // el nailon se quema
  e.fuego = { t: world.time, fuerza: 1, salto: world.time + SALTA * (0.8 + Math.random() * 0.5) }; emit(world, 'prende', { pos: e.pos.clone(), size: e.size, desde }); paga(world, 50); return true;
}
export function llamarada(world) { const P = blanco(world); if (!P.length) return fail(world, NADA); emit(world, 'llamarada', { pos: new THREE.Vector3(0, PISO, 0) }); P.forEach((e) => { prende(world, e); empuja(e, t1.set(e.pos.x, 2, 0).normalize(), 3); }); return di(`Llamarada: ${P.length} ardiendo`); }
export function columna(world) { const P = blanco(world); if (!P.length) return fail(world, NADA); P.forEach((e) => { prende(world, e); empuja(e, ARRIBA, 13); }); emit(world, 'columna', { pos: P.map((e) => new THREE.Vector3(e.pos.x, PISO, e.pos.z)) }); return di('Columna: candela del piso'); }
export function apaga(world) { const P = piezas(world).filter((e) => e.fuego); P.forEach((e) => { e.fuego = null; }); emit(world, 'lluvia', { n: P.length }); return di(P.length ? 'Aguacero de mayo: se apagó' : 'Aguacero de mayo'); }
export function latigazo(world, a, b, vista) {
  const P = cruzadas(world, a, b, vista, 1); emit(world, 'fuegazo', { a: a.clone(), b: b.clone() }); if (!P.length) return { ok: false };
  const n = b.clone().sub(a).cross(vista).normalize(); P.forEach((e) => prende(world, e)); pica(world, P, [n], 'Tajo de Candela'); return di(`Tajo de Candela: ${P.length}`);
}
/** De 0 a 1: cuánto se ha quemado. */
export const quemado = (world, e) => Math.max(e.carbon ?? 0, e.fuego ? Math.min(1, (world.time - e.fuego.t) * e.fuego.fuerza / ARDE) : 0);

// ---------- TRINCA ----------
const enTres = (g) => [0, 60, 120].map((k) => { const a = THREE.MathUtils.degToRad(k + g); return new THREE.Vector3(Math.cos(a), Math.sin(a), 0); });
export function tranca(world, id) { const e = una(world, id); if (!e) return fail(world, NADA); if (rompe(world, e)) return di('¡Se rompió!'); emit(world, 'tranque', { pos: e.pos.clone(), size: e.size }); return pica(world, [e], enTres(90 + Math.random() * 40), 'Tranque') ? di(`Tranque: ${label(e)}`) : fail(world, 'Ya no da para más cortes'); }
export function molino(world) { const P = blanco(world).filter(seCorta); if (!P.length) return fail(world, 'Ya no da para más cortes'); emit(world, 'molino', { pos: P.map((e) => e.pos.clone()) }); const n = pica(world, P, enTres(20).slice(0, 2), 'Molino'); return di(`Molino: ${n} pedazos nuevos`); }
export function ciclon(world) { const P = blanco(world); if (!P.length) return fail(world, NADA); emit(world, 'ciclon', { pos: new THREE.Vector3(0, PISO, 0) }); P.forEach((e, i) => { e.goto = null; e.orbita = { t: world.time, a: (i / P.length) * Math.PI * 2, r: 3.4 + (i % 3) * 1.3, y: 0.3 + (i % 4) * 1.4, v: 5.2, dura: 2.6, pica: world.time + 0.9 + i * 0.09 }; }); return di('Ciclón'); }
export function trinca(world, a, b, vista) {
  const P = cruzadas(world, a, b, vista); emit(world, 'trinca', { a: a.clone(), b: b.clone() }); if (!P.length) return { ok: false };
  P.forEach((e) => rompe(world, e)); const n = b.clone().sub(a).cross(vista).normalize(), g = (k) => n.clone().applyAxisAngle(vista, THREE.MathUtils.degToRad(k));
  return pica(world, P, [n, g(14), g(-14)], 'Trinca') ? di(`Trinca: ${P.length} en lascas`) : { ok: false };
}

// ---------- HONDA ----------
const CAE = 15;
/** Desde `a` con velocidad `v`. */
export function tira(world, a, v, tipo = 'bomba') { if (world.tiros.length > 24) return { ok: false }; world.tiros.push({ id: `t${world.time}-${Math.random()}`, tipo, pos: a.clone(), vel: v.clone(), t: world.time }); emit(world, 'tiro', { pos: a.clone(), tipo }); return di(MUNICION[tipo] ? `${MUNICION[tipo].nombre} en camino` : ''); }
/** La velocidad para llegar de `a` a `b` en `s` segundos, con la caída contada. */
export const punteria = (a, b, s = 0.75) => b.clone().sub(a).divideScalar(s).add(new THREE.Vector3(0, CAE * s / 2, 0));
function revienta(world, x, e) {
  if (x.tipo === 'fuego') { if (e) { prende(world, e); empuja(e, t1.copy(x.vel).normalize(), 4); } return; }
  const R = { bomba: 5.2, cohete: 4, pique: 4.6 }[x.tipo], P = piezas(world).filter((p) => p.pos.distanceTo(x.pos) < R + p.size);
  emit(world, 'explota', { pos: x.pos.clone(), tipo: x.tipo, r: R }); let n = 0;
  if (e && x.tipo !== 'pique') { if (!rompe(world, e)) n = pica(world, [e], [new THREE.Vector3(Math.random() - 0.5, 1, Math.random() - 0.5), new THREE.Vector3(1, Math.random() - 0.5, Math.random() - 0.5)], x.tipo === 'bomba' ? 'Bombazo' : 'Cohetazo'); }
  for (const p of [...P, ...piezas(world).filter((q) => e && q.lineage === e.lineage)]) { const d = t1.copy(p.pos).sub(x.pos), l = Math.max(0.6, d.length()); d.divideScalar(l).add(t2.set(0, 0.35, 0)).normalize(); empuja(p, d, (x.tipo === 'cohete' ? 8 : 13) * Math.max(0.15, 1 - l / (R + 2))); if (x.tipo === 'pique') prende(world, p); else if (x.tipo === 'bomba') { p.golpe = { t: world.time, dir: d.clone(), fuerza: 0.7 }; } }
  paga(world, 90 + 40 * P.length + 60 * n);
}

// ---------- TEMPORAL ----------
export function truenazo(world, id) { const e = una(world, id); if (!e) return fail(world, NADA); emit(world, 'trueno', { pos: e.pos.clone(), size: e.size }); e.calambreAt = world.time; if (rompe(world, e)) return di('¡Se rompió!'); empuja(e, t1.set((Math.random() - 0.5) * 0.6, -1, 0).normalize(), 9); e.golpe = { t: world.time, dir: new THREE.Vector3(0, -1, 0), fuerza: 1.2 }; e.carbon = Math.min(0.75, (e.carbon ?? 0) + 0.25); paga(world, 120); return di(`Truenazo: ${label(e)}`); }
export function escarcha(world) { const P = blanco(world).filter((e) => !e.hielo); if (!P.length) return fail(world, piezas(world).length ? 'Ya están congeladas: dales' : NADA); P.forEach((e, i) => { e.fuego = null; e.orbita = null; e.hielo = { t: world.time + i * 0.06 }; e.vel.set(0, 0, 0); e.goto = null; }); emit(world, 'escarcha', { pos: P.map((e) => e.pos.clone()) }); paga(world, 50 * P.length); return di(`Escarcha: ${P.length}. Dales y se rompen`); }
export function temblor(world) { const P = piezas(world); if (!P.length) return fail(world, NADA); emit(world, 'temblor', { pos: new THREE.Vector3(0, PISO, 0) }); let rotas = 0; [...P].forEach((e) => { if (rompe(world, e)) { rotas++; return; } e.enredo = null; e.titere = null; empuja(e, t1.set(e.pos.x * 0.35 + (Math.random() - 0.5), 2.2, (Math.random() - 0.5) * 1.2).normalize(), 12 + Math.random() * 5); }); paga(world, 60 * P.length); return di(rotas ? `Temblor: ${rotas} se ${rotas === 1 ? 'rompió' : 'rompieron'}` : 'Temblor'); }
export function huracan(world) { const P = blanco(world); if (!P.length) return fail(world, NADA); emit(world, 'huracan', { pos: new THREE.Vector3(0, PISO, 0) }); P.forEach((e, i) => { e.goto = null; e.hielo = null; e.orbita = { t: world.time, a: (i / P.length) * Math.PI * 2, r: 4.4 + (i % 3) * 1.5, y: -1.6 + (i % 4) * 1.6, v: 3.4 - (i % 3) * 0.5, dura: 6 }; }); return di('Huracán: el ojo está en el medio'); }

/** Un cantazo o un corte a algo congelado: lo llaman Goma y Honda. */
export const quiebra = (world, id) => { const e = una(world, id); return !!e && rompe(world, e); };

// ---------- cada cuadro ----------
export function pasoPoderes(world, dt) {
  const P = piezas(world);
  if (world.cubre) for (const e of P) e.vel.multiplyScalar(Math.exp(-dt * 9)); // brazos cruzados: todo se calma
  for (const e of P) {
    const antes = e.fijo; e.fijo = false;
    if (e.orbita) {
      const o = e.orbita, k = world.time - o.t; if (o.pica && world.time > o.pica) { o.pica = 0; pica(world, [e], [new THREE.Vector3(0.5, 0.86, 0)], 'Ciclón', 0.2); }
      if (k > o.dura) { e.orbita = null; e.goto = e.home.clone(); } else { o.a += o.v * dt * Math.min(1, k * 1.5); t1.set(Math.cos(o.a) * o.r, o.y + Math.sin(world.time * 2 + o.a) * 0.4, Math.sin(o.a) * o.r * 0.6); e.pos.lerp(t1, 1 - Math.exp(-dt * 5)); e.vel.set(0, 0, 0); e.fijo = true; }
    } else if (e.titere) { // cuelga de la mano con un resorte: se mece
      const T = e.titere; t1.copy(world.mano).add(T.d).add(t2.set(0, -1.6, 0)); T.v.addScaledVector(t1.sub(e.pos), 38 * dt).multiplyScalar(Math.exp(-dt * 4.2)); e.pos.addScaledVector(T.v, dt); e.pos.y = Math.max(PISO + e.size, e.pos.y); e.vel.set(0, 0, 0); e.fijo = true;
    } else if (e.enredo || e.hielo) { e.fijo = true; e.vel.set(0, 0, 0); if (e.hielo && e.pos.y - e.size > PISO + 0.02 && e.planes.length) e.fijo = false; }
    if (antes && !e.fijo && !e.goto && !e.planes.length) e.goto = e.home.clone();
    if (e.fuego) {
      const k = quemado(world, e); e.carbon = Math.max(e.carbon ?? 0, k);
      if (world.time > e.fuego.salto) { e.fuego.salto = Infinity; const c = P.filter((x) => x !== e && !x.fuego && !x.hielo && (x.carbon ?? 0) < 0.9 && x.pos.distanceTo(e.pos) < (x.size + e.size) * 1.45).sort((a, b) => a.pos.distanceTo(e.pos) - b.pos.distanceTo(e.pos))[0]; if (c) prende(world, c, e.pos.clone()); }
      if (k >= 1) { e.fuego = null; emit(world, 'carbon', { pos: e.pos.clone() }); }
    }
  }
  if (!world.tiros.length) return;
  for (const x of [...world.tiros]) {
    x.vel.y -= CAE * dt; x.pos.addScaledVector(x.vel, dt); const e = P.find((p) => p.pos.distanceTo(x.pos) < p.size * 0.92 + 0.3), piso = x.pos.y < PISO + 0.3, viejo = world.time - x.t > 4;
    if (e || piso || viejo) { world.tiros.splice(world.tiros.indexOf(x), 1); if (!viejo) revienta(world, x, e); }
  }
}
export function conPoderes(world) { if (!world.pasos.includes(pasoPoderes)) world.pasos.push(pasoPoderes); world.quiebra = (id) => quiebra(world, id); return world; }
