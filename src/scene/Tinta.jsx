// La tinta: una línea oscura donde cambia la silueta. Mira la profundidad, así sale igual en un modelo nuestro, del Almacén o recién cortado.
import { forwardRef, useMemo } from 'react';
import { Uniform, Vector3 } from 'three';
import { LUZ } from './toon.js';
import { Effect, EffectAttribute } from 'postprocessing';

// el color de la línea sale de la sombra de la paleta, no es negro
const LUZ_TINTA = new Uniform(new Vector3());
export const ponTinta = () => LUZ_TINTA.value.copy(LUZ.shade.value).multiplyScalar(0.3).addScalar(0.02).multiply(LUZ_TINTA.value.clone().set(0.35, 0.3, 0.4));

const frag = /* glsl */ `
  uniform float grosor; uniform vec3 tinta;
  float w(const in vec2 p) { return 1.0 / max(0.001, -getViewZ(readDepth(p))); } // 1/z es recta en un plano: solo saltan los bordes
  void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
    vec2 px = texelSize * grosor;
    float c = w(uv);
    float s = abs(w(uv + vec2(px.x, 0.0)) + w(uv - vec2(px.x, 0.0)) - 2.0 * c) + abs(w(uv + vec2(0.0, px.y)) + w(uv - vec2(0.0, px.y)) - 2.0 * c);
    float linea = smoothstep(0.012, 0.045, s / c) * (1.0 - smoothstep(45.0, 90.0, 1.0 / c));
    outputColor = vec4(mix(inputColor.rgb, tinta, linea * 0.82), inputColor.a);
  }`;
class TintaEffect extends Effect {
  constructor() { super('Tinta', frag, { attributes: EffectAttribute.DEPTH, uniforms: new Map([['grosor', new Uniform(1.1)], ['tinta', LUZ_TINTA]]) }); }
}
export const Tinta = forwardRef(function Tinta({ grosor = 1.1 }, ref) {
  const e = useMemo(() => new TintaEffect(), []);
  e.uniforms.get('grosor').value = grosor;
  return <primitive ref={ref} object={e} dispose={null} />;
});
