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
import { pushLog } from '../core/store.js';
import { pickNearest } from './Controller.jsx';

export const puntero = { pos: new THREE.Vector3(), sobre: null, tajo: null };

const ray = new THREE.Raycaster(), plano = new THREE.Plane(), vista = new THREE.Vector3(), ORIGEN = new THREE.Vector3();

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
    let g = null; // gesto en curso: { id, x, y, movio, pid }

    const baja = (ev) => {
      if (ev.button !== 0) return;
      if (g) { suelta(); return; } // segundo dedo: es para girar o acercar
      mide(ev);
      g = { id: world.oleada ? null : busca(), x: ev.clientX, y: ev.clientY, movio: false, pid: ev.pointerId };
      if (g.id || world.room.active) { if (controls) controls.enabled = false; }
      if (!g.id && world.room.active) puntero.tajo = { a: puntero.pos.clone(), b: puntero.pos.clone() };
    };
    const mueve = (ev) => {
      if (g && ev.pointerId !== g.pid) return;
      mide(ev);
      if (!g) { puntero.sobre = ev.pointerType === 'mouse' ? busca() : null; el.style.cursor = puntero.sobre ? 'grab' : world.room.active ? 'crosshair' : ''; return; }
      if (!g.movio && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > 8) {
        g.movio = true;
        if (g.id) { const r = tactGrab(world, g.id, puntero.pos, 'puntero'); if (r.log) pushLog(r.log); }
      }
      if (puntero.tajo) puntero.tajo.b.copy(puntero.pos);
      if (puntero.tajo && world.oleada && puntero.tajo.a.distanceTo(puntero.pos) > 3.2) {
        const v = camera.getWorldDirection(new THREE.Vector3()); v.callado = true;
        const r = slash(world, puntero.tajo.a, puntero.pos.clone(), v);
        if (r.ok && r.log) pushLog(r.log);
        puntero.tajo.a.copy(puntero.pos);
      }
    };
    const suelta = () => {
      if (controls) controls.enabled = true;
      if (world.tact?.via === 'puntero') tactRelease(world);
      puntero.tajo = null;
      g = null;
    };
    const sube = (ev) => {
      if (!g || ev.pointerId !== g.pid) return;
      mide(ev);
      let r = null;
      if (g.id && !g.movio) r = toggleTarget(world, g.id);
      else if (!g.id && g.movio && puntero.tajo && !world.oleada) r = slash(world, puntero.tajo.a, puntero.pos.clone(), camera.getWorldDirection(new THREE.Vector3()));
      else if (!g.id && !g.movio && world.targets.length) r = toggleTarget(world, null);
      if (r?.log) pushLog(r.log);
      suelta();
      if (ev.pointerType !== 'mouse') puntero.sobre = null;
    };
    const fuera = () => { puntero.sobre = null; };
    // en captura y sobre el contenedor: decide antes que OrbitControls
    casa.addEventListener('pointerdown', baja, true);
    window.addEventListener('pointermove', mueve);
    window.addEventListener('pointerup', sube);
    window.addEventListener('pointercancel', suelta);
    el.addEventListener('pointerleave', fuera);
    return () => {
      casa.removeEventListener('pointerdown', baja, true);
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
