import * as THREE from 'three';

// ============================================================================
// SGX SHADERS (Adapted from Spatialgineers `sgx-shaders` MCP specification)
// 1. Ope Ope ROOM / KROOM Surgical Energy Dome (Fresnel + 5-octave FBM + Latitude Grid)
// 2. Technical SGX Floor with 4 Dynamic Shockwave Ripples
// 3. Holographic SCAN Curtain Shader
// ============================================================================

export function createRoomDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color('#00DDFF') },
      uColorB: { value: new THREE.Color('#32527B') },
      uExpansion: { value: 0 },
      uIsKroom: { value: 0 },
      uLiteMode: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uExpansion;
      uniform float uIsKroom;
      uniform float uLiteMode;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Unrolled 4-octave FBM (GPU driver safe per sgx-shaders rules)
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
        v += a * noise(p); p = rot * p * 2.02; a *= 0.5;
        v += a * noise(p); p = rot * p * 2.03; a *= 0.5;
        v += a * noise(p); p = rot * p * 2.01; a *= 0.5;
        v += a * noise(p);
        return v;
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - abs(dot(viewDir, normalize(vNormal))), 2.2);

        // Surgical spherical grid lines (latitude & longitude)
        float latGrid = smoothstep(0.95, 0.99, abs(sin(vUv.y * 62.8318)));
        float lonGrid = smoothstep(0.96, 0.995, abs(sin(vUv.x * 94.2477)));
        float gridMask = max(latGrid, lonGrid) * 0.42;

        // Horizontal scanning equator wave
        float scanWave = smoothstep(0.04, 0.0, abs(fract(vUv.y * 3.0 - uTime * 0.35) - 0.5));

        float plasma = 0.25;
        if (uLiteMode < 0.5) {
          vec2 q = vUv * 5.0 + vec2(uTime * 0.08, -uTime * 0.05);
          plasma = fbm(q + fbm(q + uTime * 0.1));
        }

        vec3 baseCol = mix(uColorB, uColorA, clamp(plasma * 1.3 + scanWave * 0.5, 0.0, 1.0));
        if (uIsKroom > 0.5) {
          baseCol = mix(baseCol, vec3(0.992, 0.8, 0.051), 0.55 + 0.35 * sin(uTime * 4.0 + vUv.y * 12.0));
        }

        float alpha = (fresnel * 0.32 + gridMask * 0.28 + scanWave * 0.18 + plasma * 0.09) * uExpansion;
        gl_FragColor = vec4(baseCol, clamp(alpha, 0.0, 0.65));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
  });
}

export function createFloorRippleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uRoomRadius: { value: 0.0 },
      uArMode: { value: 0.0 },
      uPrimaryColor: { value: new THREE.Color('#00DDFF') },
      uSecondaryColor: { value: new THREE.Color('#32527B') },
      uActionColor: { value: new THREE.Color('#FDCC0D') },
      // Up to 4 ripples: vec4(x, z, startTime, colorType)
      uRipples: {
        value: [
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0),
          new THREE.Vector4(0, 0, -100, 0),
        ],
      },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uRoomRadius;
      uniform float uArMode;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uActionColor;
      uniform vec4 uRipples[4];

      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec2 xz = vWorldPos.xz;
        float dist = length(xz);

        // Distance fade (horizon integration)
        float distFade = smoothstep(55.0, 8.0, dist);

        // Engineering 1m & 5m grid lines
        vec2 grid1 = abs(fract(xz - 0.5) - 0.5) / fwidth(xz);
        float line1 = 1.0 - min(min(grid1.x, grid1.y), 1.0);

        vec2 grid5 = abs(fract(xz * 0.2 - 0.5) - 0.5) / fwidth(xz * 0.2);
        float line5 = 1.0 - min(min(grid5.x, grid5.y), 1.0);

        // Concentric depth calibration rings at 6m, 12m, 18m for 3D depth perception
        float depthRings =
          smoothstep(0.18, 0.0, abs(dist - 6.0)) * 0.35 +
          smoothstep(0.18, 0.0, abs(dist - 12.0)) * 0.35 +
          smoothstep(0.18, 0.0, abs(dist - 18.0)) * 0.35;

        // Ope Ope Room perimeter circle ring on the floor
        float roomRing = 0.0;
        float insideRoom = 0.0;
        if (uRoomRadius > 0.5) {
          roomRing = smoothstep(0.45, 0.0, abs(dist - uRoomRadius));
          insideRoom = smoothstep(uRoomRadius + 0.5, uRoomRadius - 1.5, dist);
        }

        // Radial radar pulse inside Room
        float radarPulse = 0.0;
        if (uRoomRadius > 0.5) {
          float waveR = mod(uTime * 9.0, uRoomRadius);
          radarPulse = smoothstep(1.2, 0.0, abs(dist - waveR)) * insideRoom * 0.45;
        }

        // 4 dynamic interaction ripples (per sgx-shaders floor spec)
        float rippleAccum = 0.0;
        vec3 rippleCol = uPrimaryColor;
        for (int i = 0; i < 4; i++) {
          float age = uTime - uRipples[i].z;
          if (age >= 0.0 && age < 2.2) {
            float rDist = length(xz - uRipples[i].xy);
            float rRadius = age * 16.0;
            float ring = smoothstep(0.9, 0.0, abs(rDist - rRadius)) * (1.0 - age / 2.2);
            rippleAccum += ring;
            if (uRipples[i].w > 0.5) {
              rippleCol = mix(rippleCol, uActionColor, ring);
            }
          }
        }

        vec3 col = mix(uSecondaryColor * 0.5, uPrimaryColor, insideRoom * 0.55);
        col = mix(col, uPrimaryColor, line5 * 0.65 + depthRings + radarPulse);
        col = mix(col, uActionColor, roomRing * 0.9);
        col += rippleCol * rippleAccum * 1.2;

        float baseAlpha = (line1 * 0.16 + line5 * 0.38 + depthRings * 0.55 + roomRing * 0.85 + radarPulse + rippleAccum * 0.75) * distFade;
        // In AR Passthrough mode, keep only crisp holographic lines & ripples so real camera shows through clearly
        float arAlpha = (line1 * 0.12 + line5 * 0.45 + depthRings * 0.65 + roomRing * 0.95 + radarPulse * 0.9 + rippleAccum * 0.9) * distFade;
        float finalAlpha = mix(baseAlpha, arAlpha, uArMode);
        gl_FragColor = vec4(col, clamp(finalAlpha, 0.0, 0.92));
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

export function createScanCurtainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#00DDFF') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;

      void main() {
        float scanLine = smoothstep(0.92, 0.99, abs(sin(vUv.y * 80.0 + uTime * 12.0)));
        float edgeGlow = smoothstep(0.5, 0.0, abs(vUv.x - 0.5));
        float alpha = (0.14 + scanLine * 0.35) * edgeGlow;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}
