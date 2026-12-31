// ==========================================
// EL LOOK: anime
// La luz de la receta «Anime» de Look pintado (Spatialgineers, MIT): tono plano en tres pasos, sombra que se va
// al violeta y conserva el color de la cosa, brillo recortado y contorno. Aquí vive dentro de un material de three
// para no perder los planos de corte, los huesos ni las sombras. La línea la pone Tinta.jsx; los golpes, Impacto.jsx.
// ==========================================
import * as THREE from 'three';

// Paletas de Look pintado
export const PALETAS = {
  Cielo: { key: '#fff4d6', shade: '#3d3a8c', rim: '#fff0b0', mid: '#c3d2f2' },
  Alba: { key: '#fff3d0', shade: '#6a3f7c', rim: '#ffd35c', mid: '#f0a898' },
  Taller: { key: '#ffd48a', shade: '#1d3350', rim: '#48d6c8', mid: '#cf8a6a' },
  Voltio: { key: '#fff1b8', shade: '#12244a', rim: '#00ddff', mid: '#a9bcd8' },
};
const pantalla = (c) => { const n = parseInt(c.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }; // se mezcla en color de pantalla, como un pintor
export const LUZ = { key: { value: pantalla('#fff4d6') }, shade: { value: pantalla('#3d3a8c') }, rim: { value: pantalla('#fff0b0') }, mid: { value: pantalla('#c3d2f2') }, sol: { value: new THREE.Vector3(-0.4, 0.75, 0.55).normalize() } };
export function ponLuz(paleta, sol) {
  const p = PALETAS[paleta] ?? PALETAS.Cielo;
  for (const k of ['key', 'shade', 'rim', 'mid']) LUZ[k].value.copy(pantalla(p[k]));
  if (sol) LUZ.sol.value.set(...sol).normalize();
}

const LUCES = /* glsl */`
  varying vec3 vViewPosition;
  struct ToonMaterial { vec3 diffuseColor; };
  float gSol = 0.0; vec3 gFuego = vec3(0.0); // sol con su sombra, y las lámparas
  void RE_Direct_Anime( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
    float h = dot( geometryNormal, directLight.direction ) * 0.5 + 0.5;
    #if NUM_DIR_LIGHTS > 0
    if ( dot( directLight.direction, directionalLights[ 0 ].direction ) > 0.9999 ) { gSol = min( h, mix( 0.3, 1.0, directLight.color.r / max( directionalLights[ 0 ].color.r, 1e-3 ) ) ); return; }
    #endif
    gFuego += directLight.color * ( smoothstep( 0.5, 0.56, h ) * 0.75 + 0.25 );
  }
  void RE_IndirectDiffuse_Anime( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {}
  #define RE_Direct RE_Direct_Anime
  #define RE_IndirectDiffuse RE_IndirectDiffuse_Anime
  uniform vec3 uFilo, uKey, uShade, uRim, uMid, uSol; uniform float uGamma, uMetal; uniform vec4 uGrano; varying vec3 vO;
  float hh( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
  float nn( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( hh( i ), hh( i + vec3( 1, 0, 0 ) ), f.x ), mix( hh( i + vec3( 0, 1, 0 ) ), hh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( hh( i + vec3( 0, 0, 1 ) ), hh( i + vec3( 1, 0, 1 ) ), f.x ), mix( hh( i + vec3( 0, 1, 1 ) ), hh( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
  vec3 aPantalla( vec3 c ) { return pow( max( c, 0.0 ), vec3( 0.4545 ) ); }
  vec3 aLineal( vec3 c ) { return pow( max( c, 0.0 ), vec3( 2.2 ) ); }
`;
const PINTA = /* glsl */`
  {
    vec3 alb = aPantalla( diffuseColor.rgb ), V = normalize( vViewPosition ), N = normalize( normal ), SV = normalize( ( viewMatrix * vec4( uSol, 0.0 ) ).xyz );
    if ( uGrano.w > 0.5 ) { // veta de madera, a pincel: va a lo largo de la pieza
      vec3 g = vO * uGrano.xyz; float v = nn( g + nn( g * 0.35 ) * 2.2 ), fina = nn( g * 2.7 + 9.0 );
      alb *= 0.9 + 0.2 * v; alb *= 1.0 - 0.3 * smoothstep( 0.6, 0.68, fina ) * smoothstep( 0.35, 0.6, v );
    } else if ( uGrano.w < -0.5 ) { // desgaste de metal, hueso y tela
      float m = nn( vO * vec3( 5.0, 14.0, 5.0 ) + nn( vO * 4.0 ) * 2.0 ) * 0.55 + nn( vO * 23.0 ) * 0.45; alb *= 1.02 - 0.09 * smoothstep( 0.56, 0.66, m );
    }
    float h = gSol, w = max( fwidth( h ), 0.004 ), a = smoothstep( 0.53 - w, 0.53 + w, h ), d = smoothstep( 0.24 - w, 0.24 + w, h );
    vec3 Lz = alb * mix( uKey, vec3( 1.0 ), 0.55 ) * 1.05 + 0.015;
    vec3 So = alb * mix( uShade * 1.5 + 0.16, vec3( 0.66, 0.58, 0.86 ), 0.4 ) + uShade * 0.09;
    vec3 c = mix( So * mix( 0.74, 1.0, d ), Lz, a );
    // un segundo medio tono muy leve por dentro de la luz: redondea sin perder lo plano
    c *= mix( 1.0, 0.93 + 0.1 * smoothstep( 0.6, 0.9, h ), a );
    if ( uMetal > 0.05 ) { // metal de anime: cielo claro arriba, banda oscura en el horizonte, rebote abajo
      vec3 R = reflect( -V, N ); vec3 Rw = ( vec4( R, 0.0 ) * viewMatrix ).xyz; float y = Rw.y + ( nn( vO * 4.0 ) - 0.5 ) * 0.12, e = 0.03;
      float cielo = smoothstep( 0.12 - e, 0.12 + e, y ), banda = smoothstep( -0.3 - e, -0.3 + e, y ) * ( 1.0 - cielo ), alto = smoothstep( 0.55 - e, 0.55 + e, y ) * ( 1.0 - smoothstep( 0.78 - e, 0.78 + e, y ) );
      c = mix( c, c * mix( uShade * 1.2 + 0.28, vec3( 0.62 ), 0.5 ), banda * 0.8 * uMetal );
      c = mix( c, mix( alb * 1.25, vec3( 1.0 ), 0.55 ), alto * mix( 0.35, 0.95, a ) * uMetal );
    }
    float s = dot( N, normalize( SV + V ) ), v2 = max( fwidth( s ), 0.002 ), corte = mix( 0.993, 0.97, uMetal );
    c = mix( c, mix( uKey, vec3( 1.0 ), 0.6 ), smoothstep( corte - v2, corte + v2, s ) * a * ( 0.5 + 0.4 * uMetal ) );
    float canto = 1.0 - max( dot( N, V ), 0.0 ), rr = smoothstep( 0.55, 0.77, canto ) * smoothstep( 0.05, 0.6, dot( N, normalize( ( viewMatrix * vec4( -uSol.x, 0.25, -uSol.z * 0.6, 0.0 ) ).xyz ) ) ), z = max( fwidth( rr ), 0.01 );
    c = mix( c, mix( uRim, vec3( 1.0 ), 0.3 ), smoothstep( 0.45 - z, 0.45 + z, rr ) * 0.75 * smoothstep( 0.004, 0.02, length( fwidth( N ) ) ) ); // una cara plana no tiene contorno
    c += alb * aPantalla( gFuego * 0.05 ) * 0.9;
    outgoingLight = aLineal( c ) + totalEmissiveRadiance;
    outgoingLight += uFilo * ( 1.0 - smoothstep( 0.0, 0.09, filo ) );
    // Candela: se apaga y arde por las orillas
    outgoingLight = mix( outgoingLight, vec3( 0.04, 0.015, 0.02 ) + vec3( 1.7, 0.5, 0.08 ) * smoothstep( 0.25, 0.95, canto + 0.25 * nn( vO * 6.0 ) ), clamp( uGamma, 0.0, 1.0 ) * 0.88 );
    outgoingLight += vec3( 1.8, 0.8, 0.25 ) * max( 0.0, uGamma - 1.0 );
  }`;

/** Un material cualquiera → anime. `filo`: color que se enciende donde pasa un corte. */
export function aToon(m, filo) {
  if (m.isMeshBasicMaterial || m.isShaderMaterial) return m.clone();
  const t = new THREE.MeshToonMaterial({
    color: m.color, map: m.map ?? null, emissive: m.emissive ?? '#000', emissiveMap: m.emissiveMap ?? null,
    emissiveIntensity: Math.min(m.emissiveIntensity ?? 1, 2.4), alphaMap: m.alphaMap ?? null, alphaTest: m.alphaTest, transparent: m.transparent, opacity: m.opacity,
    side: m.side, vertexColors: m.vertexColors, depthWrite: m.depthWrite, name: m.name,
  });
  t.userData.doble = m.side === THREE.DoubleSide;
  // los modelos con textura traen el metal pintado o en mapa: ahí no se inventa brillo
  t.userData.u = { uMetal: { value: m.map || m.metalnessMap ? 0 : m.metalness ?? 0 }, uGrano: { value: new THREE.Vector4(...(m.userData.grano ?? [0, 0, 0, 0])) }, uGamma: { value: 0 }, uFilo: { value: new THREE.Color(filo ?? '#000').multiplyScalar(filo ? 2.2 : 0) } };
  t.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, t.userData.u, { uKey: LUZ.key, uShade: LUZ.shade, uRim: LUZ.rim, uMid: LUZ.mid, uSol: LUZ.sol });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vO;${m.userData.junta ? ' attribute vec3 aO;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvO = ${m.userData.junta ? 'aO' : 'position'};`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_toon_pars_fragment>', LUCES)
      // un poco de sesgo de mipmap: quita el grano de foto y deja la forma pintada
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 pinta = texture2D( map, vMapUv, 1.2 );
          pinta.a = texture2D( map, vMapUv ).a;
          pinta.rgb = pow( max( pinta.rgb, 0.0 ), vec3( 0.86 ) );
          diffuseColor *= pinta;
          float gris = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
          diffuseColor.rgb = max( mix( vec3( gris ), diffuseColor.rgb, 1.2 ), 0.0 );
        #endif`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float filo = 1e3;
        #if NUM_CLIPPING_PLANES > 0
          for ( int i = 0; i < NUM_CLIPPING_PLANES; i ++ ) filo = min( filo, clippingPlanes[ i ].w - dot( vClipPosition, clippingPlanes[ i ].xyz ) );
        #endif`)
      .replace('#include <opaque_fragment>', `${PINTA}\n#include <opaque_fragment>`);
  };
  const llave = m.userData.junta ? 'sgx-anime-junta' : 'sgx-anime';
  t.customProgramCacheKey = () => llave;
  return t;
}

/** Pasa un objeto entero a anime, sin tocar el original. */
export function toonifica(obj) {
  const hechos = new Map();
  const de = (m) => { if (!hechos.has(m)) hechos.set(m, aToon(m)); return hechos.get(m); };
  obj.traverse((c) => { if (c.isMesh) c.material = Array.isArray(c.material) ? c.material.map(de) : de(c.material); });
  return obj;
}
