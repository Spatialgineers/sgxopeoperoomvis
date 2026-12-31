import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MISIONES, miraMisiones } from '../src/pase/misiones.js';
import { ESTANTE, arma, armaEstante, busca } from '../almacen/indice.mjs';
import { planea } from '../herramientas/sube_estante.mjs';
import { PIRATAS } from '../src/piezas/piratas.js';
import { MESAS } from '../src/almacen/mesas.js';

describe('misiones del SGX Pass', () => {
  const corre = (evs) => { const L = new Set(); const mira = miraMisiones((id) => L.add(id)); evs.forEach(mira); return [...L]; };
  const def = (id) => ({ id });
  it('stay inside what the Summit rules allow', () => {
    expect(MISIONES.length).toBeLessThanOrEqual(10);
    expect(MISIONES.every((m) => m.xp >= 1 && m.xp <= 80 && Number.isInteger(m.xp))).toBe(true);
    expect(new Set(MISIONES.map((m) => m.id)).size).toBe(MISIONES.length);
  });
  it('one stroke means the same instant, not three cuts in a row', () => {
    expect(corre([1, 2, 3].map((t) => ({ type: 'cut', t, def: def('op-ope') })))).toEqual([]);
    expect(corre([1, 1, 1].map((t) => ({ type: 'cut', t, def: def('op-ope') })))).toEqual(['un-solo-tajo']);
  });
  it('only an Almacén piece counts as corte criollo', () => {
    expect(corre([{ type: 'cut', t: 0, def: def('o-luffy') }])).toEqual([]);
    expect(corre([{ type: 'cut', t: 0, def: def('a-pilon') }])).toEqual(['corte-criollo']);
  });
  it('every mission can be earned', () => {
    const p = {};
    expect(corre([{ type: 'room-open' }, ...[1, 1, 1].map((t) => ({ type: 'cut', t, def: def('a-pilon') })), { type: 'heart-return' }, { type: 'shambles', to: [p, p, p] }, { type: 'cut', t: 9, def: def('pi-cofre'), tesoro: true }, { type: 'oleada-fin', cortadas: 20 }, { type: 'tutorial-fin' }]).sort()).toEqual(MISIONES.map((m) => m.id).sort());
  });
});

describe('el Almacén', () => {
  const copia = JSON.parse(fs.readFileSync(new URL('../almacen/copia.json', import.meta.url)));
  const L = arma({ ...copia, sinPieza: /\bni[nñ][oa]s?\b/i });
  it('every ready-made table exists in the catalog', () => {
    const ids = new Set(L.map((p) => p.id));
    const faltan = MESAS.flatMap((m) => m.piezas.map(([id]) => id)).filter((id) => (id.startsWith('a-') && !ids.has(id)) || (id.startsWith('pi-') && !PIRATAS[id]));
    expect(faltan).toEqual([]);
  });
  it('children are never on the menu', () => { expect(L.filter((p) => /\bni[nñ][oa]s?\b/i.test(p.nombre))).toEqual([]); });
  it('finds things the way people say them', () => { expect(busca(L, 'lighthouse').piezas[0].nombre).toMatch(/faro/i); });
});

describe('estante One Piece', () => {
  it('drops anything that does not live on our shelf', () => {
    const bien = { id: 'o-luffy', nombre: 'Luffy', tipo: 'modelo', url: `${ESTANTE}o-luffy.glb` };
    const L = armaEstante({ piezas: [bien, { ...bien, id: 'o-x', url: 'https://otro.com/x.glb' }, { ...bien, id: '../x' }, { ...bien, id: 'o-y', foto: 'javascript:alert(1)' }, null] });
    expect(L.map((p) => p.id)).toEqual(['o-luffy', 'o-y']);
    expect(L[1].foto).toBe('');
    expect(armaEstante(null)).toEqual([]);
  });
  it('plans a folder: names, groups, photos and what it refuses', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'op-'));
    fs.mkdirSync(path.join(d, 'Sombreros de paja')); fs.mkdirSync(path.join(d, 'Wanted'));
    fs.writeFileSync(path.join(d, 'Sombreros de paja/Roronoa_Zoro.glb'), 'glTF....');
    fs.writeFileSync(path.join(d, 'Sombreros de paja/Roronoa_Zoro.foto.webp'), 'x');
    fs.writeFileSync(path.join(d, 'Sombreros de paja/falso.glb'), 'nope');
    fs.writeFileSync(path.join(d, 'Wanted/ñandú.png'), 'x');
    fs.writeFileSync(path.join(d, 'Wanted/x.fbx'), 'x');
    const { plan, mal } = planea(d);
    fs.rmSync(d, { recursive: true });
    expect(plan.map((p) => [p.id, p.nombre, p.sub, p.tipo, !!p.foto])).toEqual([['o-sombreros-de-paja-roronoa-zoro', 'Roronoa Zoro', 'Sombreros de paja', 'modelo', true], ['o-wanted-nandu', 'Ñandú', 'Wanted', 'imagen', false]]);
    expect(mal).toHaveLength(2);
    expect(armaEstante({ piezas: plan.map((p) => ({ ...p, url: ESTANTE + p.sube.nombre, foto: '' })) })).toHaveLength(2);
  });
});
