// ==========================================
// EL UNIVERSO: en qué estilo se dibujan las piezas y en cuál el mundo (src/look/universos.js).
// «Se pinta a golpes»: el mundo empieza a lápiz sobre papel y cada golpe riega color, como en el Multiverso.
// En anime y sin lápiz el pase está apagado y no cuesta nada.
// ==========================================
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Pass } from 'postprocessing';
import { COMUN, CUERPOS, LINEA } from '../look/universos.js';
import { bus } from '../core/store.js';
import { world } from '../core/instance.js';
import { CAPA } from './Impacto.jsx';
import { LUZ } from './toon.js';

const f = (value) => ({ value }), MANCHAS = 28;
const funcion = (id, n) => (id === 'anime' ? `vec4 ${n}(){ return T(vUv); }` : `${CUERPOS[id].replace('void main()', `void ${n}_()`)}\nvec4 ${n}(){ ${n}_(); return o; }`);

class UniversoPass extends Pass {
  constructor(escena, camara) {
    super('Universo');
    this.escena = escena; this.camara = camara; this.enabled = false; this.needsDepthTexture = true; this.llave = '';
    this.mascara = new THREE.WebGLRenderTarget(4, 4);
    this.manchas = Array.from({ length: MANCHAS }, () => new THREE.Vector4(0, 0, 0, -1)); this.golpes = []; this.lapiz = false;
    this.u = { uTex: f(null), uDep: f(null), uMas: f(this.mascara.texture), uPx: f(new THREE.Vector2()), uLuz: f(new THREE.Vector2(-0.5, 0.8)), uAnc: f(new THREE.Vector2()), uE: f(1), uB: f(0), uTin: f(new THREE.Vector3(0.36, 0.62, 0.72)), uTin2: f(new THREE.Vector3(0.83, 0.58, 0.32)), uNF: f(new THREE.Vector2(0.1, 320)), uMan: f(this.manchas), uLapiz: f(0), uAsp: f(1), uTodo: f(0) };
  }
  pon(piezas, mundo, lapiz) {
    const k = [piezas, mundo].join(); this.lapiz = lapiz; this.enabled = piezas !== 'anime' || mundo !== 'anime' || lapiz;
    if (k === this.llave) return;
    this.llave = k; this.fullscreenMaterial?.dispose();
    this.fullscreenMaterial = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: this.u,
      vertexShader: 'out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `precision highp float; precision highp int; in vec2 vUv; out vec4 o;
        uniform sampler2D uTex, uMas; uniform highp sampler2D uDep; uniform vec2 uPx, uLuz, uAnc, uNF; uniform float uE, uB, uLapiz, uAsp, uTodo; uniform vec3 uTin, uTin2; uniform vec4 uMan[${MANCHAS}]; float uFondo;
        ${COMUN}
        ${LINEA.replace('vec4 T(vec2 u){ return textureLod(uTex,u,0.); }', 'vec4 T(vec2 u){ return vec4(pow(clamp(textureLod(uTex,u,0.).rgb,0.,1.),vec3(.4545)),1.); }')
          .replace(/float Z\(vec2 u\)\{[^}]*\}/, 'float Z(vec2 u){ return uNF.x*uNF.y/(uNF.y-textureLod(uDep,u,0.).r*(uNF.y-uNF.x)); }')}
        ${funcion(piezas, 'dePiezas')}
        ${mundo === piezas ? 'vec4 deMundo(){ return dePiezas(); }' : funcion(mundo, 'deMundo')}
        // lápiz sobre papel: línea, rayado en lo oscuro y el grano
        vec3 aLapiz(){ vec2 px = gl_FragCoord.xy/uE, j = (vec2(ns(px*.07+uB),ns(px*.07+9.+uB))-.5)*uPx*uE*2.4; float l = lum(T(vUv).rgb), li = max(linea(vUv+j,1.1), linea(vUv-j*1.4,.8)*.6), g = .55+.45*ns(px*.8);
          float a = step(abs(fract((px.x+px.y*1.1+ns(px*.05)*5.)/5.)-.5), smoothstep(.62,.12,l)*.26), b = step(abs(fract((px.x*1.1-px.y+ns(px*.05+7.)*5.)/6.)-.5), smoothstep(.3,.05,l)*.24);
          return mix(vec3(.955,.93,.87)*(.96+.05*ns(px*1.1)), vec3(.24,.23,.28), clamp(li*.95+a*.42*g+b*.4*g,0.,.95)); }
        void main(){
          float m = step(.5, texture(uMas, vUv).a); uFondo = 1.-m; vec3 c = m > .5 ? dePiezas().rgb : deMundo().rgb;
          if(uLapiz > .5 && m < .5){ float p = uTodo; vec2 q = vec2((vUv.x-.5)*uAsp, vUv.y-.5); for(int i=0;i<${MANCHAS};i++){ if(uMan[i].w < 0.) continue; vec2 v = q-uMan[i].xy; float an = atan(v.y,v.x), r = uMan[i].z*(.72+.5*ns(vec2(an*2.2+float(i)*9.,float(i)))+.16*ns(vec2(an*9.,float(i)*3.))); p = max(p, smoothstep(r, r*.86, length(v))); }
            float borde = p*(1.-p)*4.; c = mix(aLapiz(), c, p); c = mix(c, c*.7, borde*.6); }
          o = vec4(pow(clamp(c,0.,1.),vec3(2.2)),1.); }`,
    });
  }
  /** El color de las tintas (manga, grabado, neón) sale del lugar: así no pelea con él. */
  setDepthTexture(t) { this.u.uDep.value = t; }
  mancha(punto, tam) { this.golpes.push({ p: punto.clone(), tam, t: world.time }); if (this.golpes.length > 90) this.golpes.shift(); }
  render(gl, entra, sale) {
    const { escena: S, camara: C, u } = this, capas = C.layers.mask, fondo = S.background, sombra = gl.shadowMap.autoUpdate, alfa = gl.getClearAlpha();
    S.traverse((o) => { if (o.isLight) o.layers.enable(CAPA); });
    C.layers.set(CAPA); S.background = null; gl.shadowMap.autoUpdate = false; gl.setClearAlpha(0);
    gl.setRenderTarget(this.mascara); gl.clear(); gl.render(S, C);
    C.layers.mask = capas; S.background = fondo; gl.shadowMap.autoUpdate = sombra; gl.setClearAlpha(alfa);
    // el tamaño sale de la imagen que llega: si la resolución cambió a mitad, el del renderer ya no es el mismo
    if (this.mascara.width !== entra.width || this.mascara.height !== entra.height) this.setSize(entra.width, entra.height);
    u.uTex.value = entra.texture; u.uE.value = Math.max(0.7, entra.height / 720); u.uB.value = Math.floor(world.time * 8) % 97; u.uNF.value.set(C.near, C.far);
    const l = LUZ.sol.value.clone().transformDirection(C.matrixWorldInverse); u.uLuz.value.set(l.x, l.y).normalize(); u.uLapiz.value = this.lapiz ? 1 : 0;
    if (this.lapiz) {
      const G = this.golpes.slice(-MANCHAS), v = new THREE.Vector3(); u.uTodo.value = Math.max(0, Math.min(1, (this.golpes.length - 34) / 14)); // con muchos golpes el mundo queda pintado entero
      this.manchas.forEach((m, i) => { const g = G[i]; if (!g) { m.w = -1; return; } v.copy(g.p).project(C); const k = Math.min(1, (world.time - g.t) / 0.5), e = 1 - (1 - k) ** 3; m.set(v.x * 0.5 * u.uAsp.value, v.y * 0.5, g.tam * e, 1); });
    }
    gl.setRenderTarget(this.renderToScreen ? null : sale); gl.render(this.scene, this.camera);
  }
  setSize(w, h) { this.mascara.setSize(Math.max(1, w), Math.max(1, h)); this.u.uPx.value.set(1 / w, 1 / h); this.u.uAsp.value = w / h; }
}

export function Universo({ piezas, mundo, lapiz }) {
  const { scene, camera } = useThree();
  const pass = useMemo(() => { const p = new UniversoPass(scene, camera); p.pon('anime', 'anime', false); return p; }, [scene, camera]);
  useEffect(() => { pass.pon(piezas, mundo, lapiz); }, [pass, piezas, mundo, lapiz]);
  useEffect(() => { pass.golpes.length = 0; }, [pass, lapiz]);
  useEffect(() => bus.on((ev) => {
    if (ev.type === 'cut') pass.mancha(ev.pos, 0.2);
    else if (ev.type === 'explota') pass.mancha(ev.pos, 0.3);
    else if (ev.type === 'trueno' || ev.type === 'prende' || ev.type === 'quiebre') pass.mancha(ev.pos, 0.17);
    else if (ev.type === 'cantazo') pass.mancha(ev.pos, 0.16 + 0.05 * ev.fuerza);
    else if (ev.type === 'gamma' || ev.type === 'mes') pass.mancha(ev.pos, 0.22);
    else if (ev.type === 'shambles') ev.to.forEach((p) => pass.mancha(p, 0.17));
    else if (ev.type === 'calambre') ev.pos.forEach((p) => pass.mancha(p, 0.15));
    else if (ev.type === 'reset') pass.golpes.length = 0;
  }), [pass]);
  useEffect(() => () => pass.dispose(), [pass]);
  useFrame(() => {});
  return <primitive object={pass} dispose={null} />;
}
