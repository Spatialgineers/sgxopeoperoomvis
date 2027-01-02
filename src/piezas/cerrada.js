// Del skill sgx-cortar-un-modelo: qué piezas llevan relleno al cortarlas.
/** ¿Tiene adentro? Que el material sea de doble cara no lo dice: Blender exporta así hasta una bola maciza. Se cuentan los bordes sueltos, una vez por geometría. */
const vistas = new WeakMap();
export function cerrada(geo) {
  if (vistas.has(geo)) return vistas.get(geo);
  const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, num = new Map(), de = new Int32Array(p.count), lados = new Map();
  geo.computeBoundingSphere(); const k = 1e4 / (geo.boundingSphere.radius || 1);
  for (let i = 0; i < p.count; i++) { const h = `${Math.round(p.getX(i) * k)},${Math.round(p.getY(i) * k)},${Math.round(p.getZ(i) * k)}`; if (!num.has(h)) num.set(h, num.size); de[i] = num.get(h); } // los vértices repetidos en las costuras son uno
  for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((j) => de[ix ? ix.getX(i + j) : i + j]); for (let j = 0; j < 3; j++) { const a = t[j], b = t[(j + 1) % 3]; if (a === b) continue; const e = a < b ? a * 4194304 + b : b * 4194304 + a; lados.set(e, (lados.get(e) ?? 0) + 1); } }
  let sueltos = 0; for (const c of lados.values()) if (c === 1) sueltos++;
  const r = sueltos < lados.size * 0.02; vistas.set(geo, r); return r;
}
