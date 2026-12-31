// ==========================================
// EL ALMACÉN EN VIVO, del lado de la página
// La lista viene de nuestro servidor (/api/almacen). Si la app corre sin servidor (un HTML suelto),
// se arma aquí mismo con lo que el Almacén deja leer desde cualquier sitio.
// ==========================================
import { useSyncExternalStore } from 'react';
import { CASA, ESTANTE, GRUPO_OP, SISTEMAS, arma, armaEstante, busca, dondeBaja } from '../../almacen/indice.mjs';
import { FRUITS } from '../config.js';
import { PIRATAS } from '../piezas/piratas.js';

const SIN_PIEZA = /\bni[nñ][oa]s?\b/i; // los niños del elenco no van en una app de cortar
let estado = { listo: false, vivo: false, piezas: [], op: 0, falla: '' };
const subs = new Set();
const pon = (p) => { estado = { ...estado, ...p }; subs.forEach((f) => f()); };
export const useCatalogo = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => estado);

// Las frutas de la app también salen en el buscador, en su estante.
const base = import.meta.env?.BASE_URL ?? './';
const BOTIN = Object.entries(PIRATAS).map(([id, p]) => ({ id, nombre: p.nombre, grupo: 'Piratas', sub: 'Hechas por SGX', tipo: 'modelo', nota: p.nota, foto: `${base}mini/${id}.webp`, texto: `pirata pirate tesoro treasure barco mar ${p.nota}`, propia: { id, name: p.nombre, grupo: 'Piratas', hecha: id, foto: `${base}mini/${id}.webp`, color: p.color, size: 1.75 } }));
const PROPIAS = BOTIN.concat(FRUITS.map((f) => ({ id: f.id, nombre: f.name, grupo: GRUPO_OP, sub: f.grupo, tipo: 'modelo', url: f.url, foto: f.foto, texto: 'fruta del diablo akuma no mi one piece', propia: f })));
/** Una mesa servida → sus piezas. */
export const mesaDefs = (m) => m.piezas.map(([id, n]) => defDe(id, n)).filter(Boolean);

const json = async (u, ms = 12000) => {
  const r = await fetch(u, { signal: AbortSignal.timeout(ms) });
  if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw new Error(`${r.status} ${u}`);
  return r.json();
};

async function directo() {
  const S = Object.keys(SISTEMAS);
  const [E, ...F] = await Promise.allSettled([json(`${ESTANTE}catalogo.json?v=${Math.floor(Date.now() / 6e5)}`), ...S.map((s) => json(`${CASA}/piezas/${s}.json`))]);
  const sistemas = {};
  F.forEach((f, i) => { if (f.status === 'fulfilled') sistemas[S[i]] = f.value; });
  const L = arma({ sistemas, sinPieza: SIN_PIEZA });
  if (!L.length) throw new Error('El Almacén no contesta');
  return [...(E.status === 'fulfilled' ? armaEstante(E.value) : []), ...L];
}

let va = null;
export function cargaCatalogo() {
  va ??= json('./api/almacen').then((j) => j.piezas).catch(directo)
    .then((L) => pon({ listo: true, vivo: true, falla: '', piezas: [...PROPIAS, ...L], op: L.filter((x) => x.grupo === GRUPO_OP).length }))
    .catch(() => { va = null; pon({ listo: true, falla: 'El Almacén no contestó. Las piezas piratas y tus archivos sí funcionan.', piezas: PROPIAS }); });
  return va;
}

export const buscaPiezas = (texto, opts) => busca(estado.piezas, texto, opts);

const DENTRO = { madera: '#ffb04a', ladrillo: '#ff7a3d', hormigon: '#7fe9ff', metal: '#00ddff' };
/** De ficha del Almacén a pieza de la mesa. Lo de adentro brilla según de qué está hecha. */
export function aDef(p) {
  if (p.propia) return p.propia;
  return { id: p.id, name: p.nombre, grupo: p.grupo, url: dondeBaja(p), foto: p.foto, tipo: p.tipo, color: DENTRO[p.dentro] ?? (p.tipo === 'imagen' ? '#fdcc0d' : '#ffc53d'), size: 1.6 };
}

/** Una pieza por su id, aunque la lista no haya llegado (solo las del Almacén, que tienen dirección fija). */
export function defDe(id, nombre) {
  const p = estado.piezas.find((x) => x.id === id) ?? PROPIAS.find((x) => x.id === id);
  if (p) return aDef(p);
  if (!id.startsWith('a-')) return null;
  return aDef({ id, nombre: nombre ?? id.slice(2).replace(/-/g, ' '), grupo: 'Almacén', url: `${CASA}/pieza/${id.slice(2)}.glb`, foto: '', tipo: 'modelo' });
}
export { GRUPO_OP };
