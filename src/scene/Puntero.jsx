// ==========================================
// RATÓN Y DEDO: todo lo de las manos, sin cámara
// Tocar una pieza la fija · arrastrarla la mueve (Takt) · con ROOM abierto, arrastrar en lo vacío es un tajo.
// Sin ROOM, arrastrar en lo vacío mira alrededor.
// ==========================================
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { world } from '../core/instance.js';
import { BRAND } from '../config.js';
import { slash, tactGrab, tactRelease, toggleTarget } from '../core/world.js';
import { bus, pushLog } from '../core/store.js';
import { pickNearest } from './Controller.jsx';
import { MODOS } from '../core/modos.js';
import { tira } from '../core/poderes.js';
import { municion, tiroDe } from './Modos.jsx';
import { acciones } from './acciones.js';

export const puntero = { pos: new THREE.Vector3(), sobre: null, tajo: null, hala: null };

const ray = new THREE.Raycaster(), plano = new THREE.Plane(), vista = new THREE.Vector3(), ORIGEN = new THREE.Vector3();

const M_ = () => MODOS[world.modo];
export function Puntero() {
  const { gl, camera, controls, size } = useThree();
  const estela = useRef();
  const geo = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)).setIndex([0, 1, 2, 2, 1, 3]), []);

  useEffect(() => {
    const el = gl.domElement, casa = el.parentElement;
    const ndc = new THREE.Vector2();
    const mide = (ev) => {
      const r = el.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2);
      camera.getWorldDirection(vista);
      plano.setFromNormalAndCoplanarPoint(vista.clone().negate(), controls?.target ?? ORIGEN);
      ray.setFromCamera(ndc, camera);
      ray.ray.intersectPlane(plano, puntero.pos);
    };
    const busca = () => pickNearest(ndc, camera, size.width / size.height, 0.01);
    let ultimo = { t: 0, x: 0, y: 0, id: null }, multi = null; // doble toque, y gestos de dos o tres dedos
    let g = null; // gesto en curso: { id, x, y, movio, pid }

    const baja = (ev) => {
      if (ev.button !== 0) return;
      if (g) { suelta(); return; } // segundo dedo: es para girar o acercar
      mide(ev);
      g = { id: world.oleada ? null : busca(), x: ev.clientX, y: ev.clientY, movio: false, pid: ev.pointerId };
      const M = MODOS[world.modo], corta = (world.room.active && world.modo === 'corta') || !!M.raya;
      if (M.hala) { if (controls) controls.enabled = false; puntero.hala = { a: puntero.pos.clone(), b: puntero.pos.clone() }; }
      if (g.id || corta) { if (controls) controls.enabled = false; }
      if (!g.id && corta) puntero.tajo = { a: puntero.pos.clone(), b: puntero.pos.clone() };
    };
    const mueve = (ev) => {
      if (g && ev.pointerId !== g.pid) return;
      mide(ev);
      if (!g) { puntero.sobre = ev.pointerType === 'mouse' ? busca() : null; el.style.cursor = puntero.sobre ? 'grab' : (world.room.active && world.modo === 'corta') || MODOS[world.modo].raya || MODOS[world.modo].hala ? 'crosshair' : ''; return; }
      if (!g.movio && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > 8) {
        g.movio = true;
        if (g.id && !M_().hala) { const r = tactGrab(world, g.id, puntero.pos, 'puntero'); if (r.log) pushLog(r.log); }
      }
      if (puntero.hala) puntero.hala.b.copy(puntero.pos);
      if (puntero.tajo) puntero.tajo.b.copy(puntero.pos);
      if (puntero.tajo && world.oleada && world.modo === 'corta' && puntero.tajo.a.distanceTo(puntero.pos) > 3.2) {
        const v = camera.getWorldDirection(new THREE.Vector3()); v.callado = true;
        const r = slash(world, puntero.tajo.a, puntero.pos.clone(), v);
        if (r.ok && r.log) pushLog(r.log);
        puntero.tajo.a.copy(puntero.pos);
      }
    };
    const suelta = () => {
      if (controls) controls.enabled = true;
      if (world.tact?.via === 'puntero') tactRelease(world);
      puntero.tajo = null; puntero.hala = null;
      g = null;
    };
    const sube = (ev) => {
      if (!g || ev.pointerId !== g.pid) return;
      mide(ev);
      let r = null;
      const ahora = performance.now(), doble = !g.movio && ahora - ultimo.t < 340 && Math.hypot(ev.clientX - ultimo.x, ev.clientY - ultimo.y) < 36 && ultimo.id === g.id;
      if (!g.movio) ultimo = { t: doble ? 0 : ahora, x: ev.clientX, y: ev.clientY, id: g.id };
      const M = MODOS[world.modo], vista = camera.getWorldDirection(new THREE.Vector3());
      if (M.hala && g.movio && puntero.hala) { const t = tiroDe(camera, puntero.hala); if (t) r = tira(world, t.o, t.v, municion.tipo); }
      else if (g.id && !g.movio && M.toca) acciones[M.toca](g.id);
      else if (M.raya && !g.id && g.movio && puntero.tajo) acciones.raya(puntero.tajo.a, puntero.pos.clone(), vista);
      else if (doble && world.room.active) { if (g.id) { const e = world.entities.find((x) => x.id === g.id); if (e) { world.targets = [e.id]; acciones.mes(); world.targets = []; } } else acciones.shambles(); }
      else if (g.id && !g.movio) r = toggleTarget(world, g.id);
      else if (!g.id && g.movio && puntero.tajo && !world.oleada) r = slash(world, puntero.tajo.a, puntero.pos.clone(), camera.getWorldDirection(new THREE.Vector3()));
      else if (!g.id && !g.movio && world.targets.length) r = toggleTarget(world, null);
      if (r?.log) pushLog(r.log);
      suelta();
      if (ev.pointerType !== 'mouse') puntero.sobre = null;
    };
    const fuera = () => { puntero.sobre = null; };
    // Dos dedos: toque = Revolú, arriba = Marea Alta, abajo = Remolino, de lado = Tajo. Tres dedos: Candela. Separarlos sigue siendo acercar.
    const centro = (T) => { let x = 0, y = 0; for (const t of T) { x += t.clientX; y += t.clientY; } return [x / T.length, y / T.length]; }, abre = (T) => Math.hypot(T[0].clientX - T[1].clientX, T[0].clientY - T[1].clientY);
    const tBaja = (ev) => { if (ev.touches.length < 2) return; const c = centro(ev.touches); multi = { n: Math.max(multi?.n ?? 0, ev.touches.length), t: performance.now(), x: c[0], y: c[1], ux: c[0], uy: c[1], s: abre(ev.touches), pinza: false }; };
    const tMueve = (ev) => { if (!multi || ev.touches.length < 2) return; [multi.ux, multi.uy] = centro(ev.touches); const s = abre(ev.touches); if (Math.abs(s - multi.s) > 42) multi.pinza = true; if (multi.pinza && honda()) { bus.emit({ type: 'fondo', d: (s - (multi.sa ?? multi.s)) * 0.02 }); } multi.sa = s; if (controls) controls.enableZoom = !honda(); };
    const tSube = (ev) => {
      if (!multi || ev.touches.length) return;
      const m = multi, dx = m.ux - m.x, dy = m.uy - m.y, l = Math.hypot(dx, dy); multi = null; ultimo.t = 0;
      if (m.pinza || !MODOS[world.modo].remolino) return;
      if (l < 18) { if (performance.now() - m.t < 340) (m.n > 2 ? acciones.gamma : acciones.shambles)(); return; }
      if (l < 48) return;
      if (Math.abs(dx) > Math.abs(dy)) acciones.corta(); else if (dy < 0) acciones.kroom(); else acciones.room();
    };
    // con la profundidad fija, la rueda y el pellizco empujan la hoja en vez de acercar la cámara
    const honda = () => world.modo === 'corta' && world.fondo !== null, rueda = (ev) => { if (!honda()) return; ev.preventDefault(); ev.stopPropagation(); bus.emit({ type: 'fondo', d: ev.deltaY > 0 ? -0.3 : 0.3 }); };
    casa.addEventListener('wheel', rueda, { passive: false, capture: true });
    casa.addEventListener('touchstart', tBaja, { passive: true }); window.addEventListener('touchmove', tMueve, { passive: true }); window.addEventListener('touchend', tSube);
    // en captura y sobre el contenedor: decide antes que OrbitControls
    casa.addEventListener('pointerdown', baja, true);
    window.addEventListener('pointermove', mueve);
    window.addEventListener('pointerup', sube);
    window.addEventListener('pointercancel', suelta);
    el.addEventListener('pointerleave', fuera);
    return () => {
      casa.removeEventListener('pointerdown', baja, true); casa.removeEventListener('wheel', rueda, { capture: true }); casa.removeEventListener('touchstart', tBaja); window.removeEventListener('touchmove', tMueve); window.removeEventListener('touchend', tSube);
      window.removeEventListener('pointermove', mueve);
      window.removeEventListener('pointerup', sube);
      window.removeEventListener('pointercancel', suelta);
      el.removeEventListener('pointerleave', fuera);
    };
  }, [gl, camera, controls, size.width, size.height]);

  // La raya amarilla del tajo mientras arrastras
  useFrame(() => {
    const t = puntero.tajo, m = estela.current;
    m.visible = !!t && t.a.distanceToSquared(t.b) > 0.2;
    if (!m.visible) return;
    camera.getWorldDirection(vista);
    const lado = new THREE.Vector3().subVectors(t.b, t.a).cross(vista).normalize().multiplyScalar(0.11);
    const P = [t.a, t.a, t.b.clone().add(lado), t.b.clone().sub(lado)];
    P.forEach((p, i) => geo.attributes.position.setXYZ(i, p.x, p.y, p.z));
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <mesh ref={estela} geometry={geo} visible={false} frustumCulled={false} renderOrder={21}>
      <meshBasicMaterial color={BRAND.YELLOW} toneMapped={false} transparent depthTest={false} side={THREE.DoubleSide} />
    </mesh>
  );
}
