// ==========================================
// EL ESTILO: dibujo animado hecho 3D
// Sombra por capas, color encendido, textura borrada como pintada a mano y una luz de borde. La tinta la pone Tinta.js.
// Todo lo que entra a la escena pasa por aquí, sea nuestro, del Almacén o tuyo: así se ve del mismo mundo.
// ==========================================
import * as THREE from 'three';

// Dos capas con la orilla suave: se lee como dibujo, pero redondea como 3D.
const N = 64, rampa = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const x = (i + 0.5) / N, paso = (a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  rampa[i] = 255 * (0.3 + 0.36 * paso(0.42, 0.52) + 0.24 * paso(0.6, 0.72) + 0.1 * paso(0.72, 1));
}
const pasos = new THREE.DataTexture(rampa, N, 1, THREE.RedFormat);
pasos.minFilter = pasos.magFilter = THREE.LinearFilter;
pasos.needsUpdate = true;

export const LUZ = { borde: { value: new THREE.Color('#bfeaff') }, sol: { value: new THREE.Vector3(-0.4, 0.75, 0.55).normalize() } }; // la cambia cada lugar

/** Un material cualquiera → su versión toon. `filo`: color que se enciende donde pasa un corte. */
export function aToon(m, filo) {
  if (m.isMeshBasicMaterial || m.isShaderMaterial) return m.clone();
  const t = new THREE.MeshToonMaterial({
    color: m.color, map: m.map ?? null, gradientMap: pasos, emissive: m.emissive ?? '#000', emissiveMap: m.emissiveMap ?? null,
    emissiveIntensity: Math.min(m.emissiveIntensity ?? 1, 2.4), alphaMap: m.alphaMap ?? null, alphaTest: m.alphaTest, transparent: m.transparent, opacity: m.opacity,
    side: m.side, vertexColors: m.vertexColors, depthWrite: m.depthWrite, name: m.name,
  });
  t.userData.doble = m.side === THREE.DoubleSide;
  t.userData.u = { uBrillo: { value: 0.1 + 0.9 * (m.metalness ?? 0) + 0.25 * Math.max(0, 0.75 - (m.roughness ?? 1)) }, uGamma: { value: 0 }, uFilo: { value: new THREE.Color(filo ?? '#000').multiplyScalar(filo ? 2.2 : 0) } };
  t.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, t.userData.u, { uBorde: LUZ.borde, uSol: LUZ.sol });
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFilo, uBorde, uSol; uniform float uGamma, uBrillo;')
      // sesgo de mipmap: borra el grano realista y deja la mancha de color; después, tres escalones por canal y más saturación
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 pinta = texture2D( map, vMapUv, 2.6 );
          pinta.a = texture2D( map, vMapUv ).a;
          pinta.rgb = pow( max( pinta.rgb, 0.0 ), vec3( 0.82 ) );
          diffuseColor *= pinta;
        #endif
        float gris = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
        diffuseColor.rgb = max( mix( vec3( gris ), diffuseColor.rgb, 1.16 ), 0.0 );`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float filo = 1e3;
        #if NUM_CLIPPING_PLANES > 0
          for ( int i = 0; i < NUM_CLIPPING_PLANES; i ++ ) filo = min( filo, clippingPlanes[ i ].w - dot( vClipPosition, clippingPlanes[ i ].xyz ) );
        #endif`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float canto = 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) );
        vec3 medio = normalize( normalize( vViewPosition ) + normalize( ( viewMatrix * vec4( uSol, 0.0 ) ).xyz ) );
        float brillo = smoothstep( 0.93, 0.985, max( 0.0, dot( normalize( normal ), medio ) ) );
        gl_FragColor.rgb += brillo * uBrillo * ( 0.25 + gl_FragColor.rgb );
        gl_FragColor.rgb += uBorde * smoothstep( 0.66, 0.72, canto ) * 0.2 * ( 0.35 + gl_FragColor.rgb );
        gl_FragColor.rgb += uFilo * ( 1.0 - smoothstep( 0.0, 0.09, filo ) );
        // Centella: la carne se apaga y arde por las orillas
        gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 0.05, 0.03, 0.07 ) + vec3( 0.35, 1.5, 0.75 ) * smoothstep( 0.25, 0.95, canto ), clamp( uGamma, 0.0, 1.0 ) * 0.86 );
        gl_FragColor.rgb += vec3( 0.6, 1.6, 0.9 ) * max( 0.0, uGamma - 1.0 );`);
  };
  t.customProgramCacheKey = () => 'sgx-toon';
  return t;
}

/** Pasa un objeto entero a toon, sin tocar el original. */
export function toonifica(obj) {
  const hechos = new Map();
  const de = (m) => { if (!hechos.has(m)) hechos.set(m, aToon(m)); return hechos.get(m); };
  obj.traverse((c) => { if (c.isMesh) c.material = Array.isArray(c.material) ? c.material.map(de) : de(c.material); });
  return obj;
}
