// ==========================================
// IMPACT FRAMES: los de Look pintado (src/look/comic.js, copiado tal cual), a 12 por segundo sobre la escena.
// comic.js pide la silueta de lo golpeado en el alfa: aquí se dibujan solo las piezas (capa 1) en una textura chica, y nada más mientras dura el golpe.
// ==========================================
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Pass } from 'postprocessing';
import { BURSTS, COMIC_F, ENERGY, FPS } from '../look/comic.js';
import { bus } from '../core/store.js';
import { LUZ } from './toon.js';

export const CAPA = 1; // las piezas de la mesa
const CUADROS = 16, calmado = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const f = (value) => ({ value }), V2 = (x = 0, y = 0) => f(new THREE.Vector2(x, y));

class ImpactoPass extends Pass {
  constructor(escena, camara) {
    super('Impacto');
    this.escena = escena; this.camara = camara; this.golpe = null; this.enabled = false; this.ultimo = -9e9;
    this.mascara = new THREE.WebGLRenderTarget(4, 4);
    const nada = new THREE.DataTexture(new Uint8Array(4), 1, 1); nada.needsUpdate = true;
    this.fullscreenMaterial = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
      vertexShader: 'out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
      // la imagen llega en lineal y comic.js trabaja en color de pantalla
      fragmentShader: COMIC_F.replace('uniform sampler2D uTex,uWord;', 'uniform sampler2D uTex,uWord,uMascara;')
        .replace('vec4 T(vec2 u){ return textureLod(uTex,u,0.); }', 'vec4 T(vec2 u){ return vec4(pow(clamp(textureLod(uTex,u,0.).rgb,0.,1.),vec3(.4545)),texture(uMascara,u).a); }')
        .replace(/o=vec4\(c,1\.\); }\s*$/, 'o=vec4(pow(clamp(c,0.,.95),vec3(2.2)),1.); }'),
      uniforms: { uTex: f(null), uMascara: f(this.mascara.texture), uWord: f(nada), uPx: V2(), uAt: V2(0.5, 0.5), uWordAt: V2(), uScale: f(1), uAsp: f(1), uBoil: f(0), uKey: LUZ.key, uMid: LUZ.mid, uShade: LUZ.shade, uRim: f(new THREE.Vector3(0, 0.867, 1)), uPop: f(new THREE.Vector3(0.992, 0.8, 0.051)), uPaper: f(new THREE.Vector3(1, 0.98, 0.89)),
        uTone: f(0), uDots: f(0), uHatch: f(0), uInk: f(0), uShift: f(0), uEcho: f(0), uKirby: f(0), uCell: f(5.5), uFx: f(0), uFf: f(0), uShake: V2(), uWordS: f(new THREE.Vector3()), uEn: f(0), uEf: f(0) },
    });
  }
  /** Nunca más de un golpe cada 1.6 s, y con movimiento reducido, sin destellos. */
  da(burst, energia, punto) {
    const t = performance.now();
    if (t - this.ultimo < 1600) return false;
    this.ultimo = t;
    this.golpe = { b: BURSTS[calmado ? 'suave' : burst], en: Object.keys(ENERGY).indexOf(energia), punto: punto?.clone(), t };
    return true;
  }
  /** Avanza el cuadro. Apagado no cuesta nada. */
  paso(dpr) {
    const g = this.golpe, u = this.fullscreenMaterial.uniforms, n = g && this.fijo != null ? this.fijo : g ? Math.floor((performance.now() - g.t) / 1000 * FPS) : CUADROS;
    if (n >= CUADROS) { this.golpe = null; this.enabled = false; return; }
    this.enabled = true;
    const azar = (k) => { const x = Math.sin((n + 1) * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x) - 0.5; }, a = calmado ? 0 : 15 * g.b.shake * Math.max(0, 1 - n / (g.b.seq.length + 3));
    u.uScale.value = dpr; u.uFx.value = g.b.seq[n] ?? 0; u.uFf.value = n; u.uShake.value.set(azar(1) * 2 * a, azar(2) * 2 * a);
    u.uEn.value = n >= 1 && n < 15 ? g.en : 0; u.uEf.value = n - 1; u.uBoil.value = (n >> 1) * 3.7;
    if (g.punto) { const p = g.punto.clone().project(this.camara); u.uAt.value.set(THREE.MathUtils.clamp(p.x * 0.5 + 0.5, 0.2, 0.8), THREE.MathUtils.clamp(p.y * 0.5 + 0.5, 0.25, 0.8)); }
  }
  render(gl, entra, sale) {
    if (Math.abs(this.mascara.width - (entra.width >> 1)) > 1 || Math.abs(this.mascara.height - (entra.height >> 1)) > 1) this.setSize(entra.width, entra.height);
    // las luces van en la misma capa: si cambia cuántas hay, three recompila todo
    const { escena: S, camara: C } = this, capas = C.layers.mask, fondo = S.background, sombra = gl.shadowMap.autoUpdate, alfa = gl.getClearAlpha();
    S.traverse((o) => { if (o.isLight) o.layers.enable(CAPA); });
    C.layers.set(CAPA); S.background = null; gl.shadowMap.autoUpdate = false; gl.setClearAlpha(0);
    gl.setRenderTarget(this.mascara); gl.clear(); gl.render(S, C);
    C.layers.mask = capas; S.background = fondo; gl.shadowMap.autoUpdate = sombra; gl.setClearAlpha(alfa);
    this.fullscreenMaterial.uniforms.uTex.value = entra.texture;
    gl.setRenderTarget(this.renderToScreen ? null : sale); gl.render(this.scene, this.camera);
  }
  setSize(w, h) { this.mascara.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); const u = this.fullscreenMaterial.uniforms; u.uPx.value.set(1 / w, 1 / h); u.uAsp.value = w / h; }
}

let vivo = null;
export const elImpacto = () => vivo; // para ?debug: elImpacto().fijo = 3 deja quieto un cuadro
/** 0 a 1: cuánto corre el tiempo. El golpe congela la acción mientras duran los cuadros extremos. */
export const pulso = () => { const g = vivo?.golpe; return g && !calmado && (performance.now() - g.t) / 1000 * FPS < Math.min(4, g.b.seq.length - 2) ? 0.06 : 1; };

export function Impacto() {
  const { scene, camera } = useThree();
  const pass = useMemo(() => new ImpactoPass(scene, camera), [scene, camera]);
  useEffect(() => {
    vivo = pass;
    const off = bus.on((ev) => {
      if (ev.type === 'tajo' && ev.nombre && !ev.oleada && (ev.k >= 3 || (ev.kroom && ev.k > 1))) pass.da(ev.kroom ? 'voltaje' : 'anime', ev.kroom ? 'rayo' : 'corte', ev.pos);
      else if (ev.type === 'cantazo' && (ev.fuerza > 2 || (ev.combo % 5 === 0 && !ev.oleada))) pass.da(ev.fuerza > 2 ? 'golpe' : 'anime', ev.fuerza > 2 ? 'onda' : 'estallido', ev.pos);
      else if (ev.type === 'quiebre') pass.da('planchas', 'vidrio', ev.pos);
      else if (ev.type === 'trueno') pass.da('voltaje', 'rayo', ev.pos);
      else if (ev.type === 'temblor') pass.da('golpe', 'vidrio', null);
      else if (ev.type === 'apreton') pass.da('tinta', 'corte', ev.pos[0]);
      else if (ev.type === 'tranque') pass.da('anime', 'corte', ev.pos);
      else if (ev.type === 'molino') pass.da('anime', 'engranes', ev.pos[0]);
      else if (ev.type === 'llamarada') pass.da('golpe', 'onda', null);
      else if (ev.type === 'explota' && ev.tipo === 'bomba') pass.da('golpe', 'estallido', ev.pos);
      else if (ev.type === 'calambre') pass.da('voltaje', 'rayo', ev.pos[0]);
      else if (ev.type === 'mes') pass.da('planchas', 'engranes', ev.pos);
      else if (ev.type === 'scan') pass.da('suave', 'colmena', ev.pos);
      else if (ev.type === 'gamma') pass.da('anime', 'estallido', ev.pos);
      else if (ev.type === 'kroom') pass.da('voltaje', 'rayo', ev.pos);
      else if (ev.type === 'shambles') pass.da('anime', 'vortice', ev.to[0]);
      else if (ev.type === 'oleada-fin' && ev.cortadas) pass.da('golpe', 'onda', null);
    });
    return () => { off(); vivo = null; pass.dispose(); };
  }, [pass]);
  useFrame(({ viewport }) => pass.paso(viewport.dpr));
  return <primitive object={pass} dispose={null} />;
}
