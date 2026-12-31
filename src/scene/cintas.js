// Cuerdas que siempre miran a la cámara: hilos, cadenas y las gomas de la honda. Una sola malla para todas.
import * as THREE from 'three';
const T = new THREE.Vector3(), L = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), V = new THREE.Vector3();
export class Cintas {
  constructor(max, tramos = 10) {
    this.max = max; this.n = tramos; this.geo = new THREE.BufferGeometry(); const v = max * (tramos + 1) * 2, i = [];
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v * 3), 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(v * 2), 2).setUsage(THREE.DynamicDrawUsage));
    for (let c = 0; c < max; c++) for (let k = 0; k < tramos; k++) { const o = (c * (tramos + 1) + k) * 2; i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    this.geo.setIndex(i); this.geo.setDrawRange(0, 0);
  }
  /** lista: { a, b, comba, ancho, tiembla, hasta } — `comba` hala hacia abajo; `hasta` 0 a 1 la va soltando. */
  pon(lista, camera, t = 0) {
    const p = this.geo.attributes.position, uv = this.geo.attributes.uv, N = Math.min(lista.length, this.max), en = (c, u, o) => { o.lerpVectors(c.a, c.b, u); const s = Math.sin(u * Math.PI); o.y -= (c.comba ?? 0) * s; if (c.tiembla) { o.x += Math.sin(u * 19 + t * 50) * c.tiembla * s; o.y += Math.cos(u * 23 + t * 44) * c.tiembla * s; } return o; };
    for (let c = 0; c < N; c++) for (let k = 0; k <= this.n; k++) {
      const C = lista[c], u = (k / this.n) * (C.hasta ?? 1); en(C, u, P); en(C, Math.min(1, u + 0.02), Q); T.subVectors(Q, P); if (T.lengthSq() < 1e-8) T.subVectors(C.b, C.a); V.subVectors(camera.position, P); L.crossVectors(T, V).normalize().multiplyScalar((C.ancho ?? 0.05) * 0.5);
      const o = (c * (this.n + 1) + k) * 2; p.setXYZ(o, P.x + L.x, P.y + L.y, P.z + L.z); p.setXYZ(o + 1, P.x - L.x, P.y - L.y, P.z - L.z); uv.setXY(o, u, 0); uv.setXY(o + 1, u, 1);
    }
    p.needsUpdate = uv.needsUpdate = true; this.geo.setDrawRange(0, N * this.n * 6);
  }
}
