// La tinta: una línea oscura donde cambia la silueta. Mira la profundidad, así sale igual en un modelo nuestro, del Almacén o recién cortado.
import { forwardRef, useMemo } from 'react';
import { Uniform } from 'three';
import { Effect, EffectAttribute } from 'postprocessing';

const frag = /* glsl */ `
  uniform float grosor;
  float w(const in vec2 p) { return 1.0 / max(0.001, -getViewZ(readDepth(p))); } // 1/z es recta en un plano: solo saltan los bordes
  void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
    vec2 px = texelSize * grosor;
    float c = w(uv);
    float s = abs(w(uv + vec2(px.x, 0.0)) + w(uv - vec2(px.x, 0.0)) - 2.0 * c) + abs(w(uv + vec2(0.0, px.y)) + w(uv - vec2(0.0, px.y)) - 2.0 * c);
    float linea = smoothstep(0.012, 0.045, s / c) * (1.0 - smoothstep(45.0, 90.0, 1.0 / c));
    outputColor = vec4(mix(inputColor.rgb, vec3(0.035, 0.03, 0.075), linea * 0.88), inputColor.a);
  }`;
class TintaEffect extends Effect {
  constructor() { super('Tinta', frag, { attributes: EffectAttribute.DEPTH, uniforms: new Map([['grosor', new Uniform(1.1)]]) }); }
}
export const Tinta = forwardRef(function Tinta({ grosor = 1.1 }, ref) {
  const e = useMemo(() => new TintaEffect(), []);
  e.uniforms.get('grosor').value = grosor;
  return <primitive ref={ref} object={e} dispose={null} />;
});
