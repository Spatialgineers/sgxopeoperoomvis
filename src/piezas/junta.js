// Une las mallas quietas de un grupo que comparten material: menos llamadas de dibujo, misma imagen.
// La veta y el desgaste se calculan con la posición original de cada parte, que viaja en el atributo `aO`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function junta(raiz) {
  raiz.updateMatrixWorld(true);
  const inv = raiz.matrixWorld.clone().invert(), por = new Map(), fuera = [];
  raiz.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.material.map) return; // con textura necesita sus uv: se queda aparte
    const m = inv.clone().multiply(o.matrixWorld), g = new THREE.BufferGeometry(), src = o.geometry, n = src.attributes.position.count;
    g.setAttribute('position', src.attributes.position.clone()); g.setAttribute('normal', src.attributes.normal.clone()); g.setAttribute('aO', src.attributes.position.clone());
    const ix = src.index ? Uint32Array.from(src.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
    if (m.determinant() < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; // en espejo, la cara mira al revés
    g.setIndex(new THREE.BufferAttribute(ix, 1)); g.applyMatrix4(m);
    if (!por.has(o.material)) por.set(o.material, []);
    por.get(o.material).push(g); fuera.push(o);
  });
  fuera.forEach((o) => o.removeFromParent());
  for (const [mat, G] of por) { const m = mat.clone(); m.userData = { ...mat.userData, junta: true }; raiz.add(new THREE.Mesh(mergeGeometries(G), m)); G.forEach((g) => g.dispose()); }
  return raiz;
}
