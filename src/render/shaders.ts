import * as THREE from 'three';

/**
 * Volumetric God-Rays Shader:
 * - Fresnel view-angle edge falloff (ZERO hard cone edges from any angle!)
 * - Animated scrolling golden dust-stream ribbons
 * - Smooth top-to-bottom vertical attenuation
 */
export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#ffe4a0') },
      uOpacity: { value: 0.16 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;

      void main() {
        // Soft edge fade using view-angle fresnel (eliminates sharp silhouette cuts!)
        float facing = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
        float edgeFade = pow(facing, 2.2);

        // Smooth vertical fade from skylight hole down to the stone floor
        float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.48, vUv.y);

        // Gently drifting golden light streaks
        float streak1 = 0.5 + 0.5 * sin(vUv.x * 38.0 + uTime * 0.45 + vUv.y * 4.0);
        float streak2 = 0.5 + 0.5 * sin(vUv.x * 22.0 - uTime * 0.3 + vUv.y * 7.5);
        float dust = mix(0.65, 1.25, streak1 * 0.6 + streak2 * 0.4);

        float alpha = edgeFade * vFade * dust * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Animated Bioluminescent Cavern Mist Shader:
 * Deep teal-indigo-violet swirling energy pool floating underneath the courtyard rim.
 */
export function createMistShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv - 0.5;
        float dist = length(p) * 2.0;
        float radial = smoothstep(1.0, 0.18, dist);

        float w1 = sin(p.x * 9.0 + uTime * 0.45 + sin(p.y * 6.0 - uTime * 0.3));
        float w2 = cos(p.y * 8.0 - uTime * 0.38 + cos(p.x * 7.0 + uTime * 0.25));
        float swirl = 0.5 + 0.5 * (w1 * 0.55 + w2 * 0.45);

        vec3 teal = vec3(0.14, 0.56, 0.78);
        vec3 violet = vec3(0.38, 0.22, 0.72);
        vec3 col = mix(violet, teal, swirl);

        float alpha = radial * (0.14 + swirl * 0.16);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Flowing Enchanted Shadow-Bridge Shimmer:
 * Soft cyan-lavender rune ripple drifting across the safe connected shadow path.
 */
export function createBridgeShimmerMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uActive: { value: 0 },
      uOffset: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uActive;
      uniform float uOffset;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv - 0.5;
        float d = length(p) * 2.0;
        float mask = smoothstep(0.98, 0.25, d);
        float pulse = 0.55 + 0.45 * sin(uTime * 3.8 - uOffset * 0.9);
        float ring = smoothstep(0.14, 0.0, abs(d - fract(uTime * 0.45 + uOffset * 0.2) * 0.95));

        vec3 c1 = vec3(0.34, 0.76, 0.98);
        vec3 c2 = vec3(0.68, 0.52, 0.98);
        vec3 col = mix(c1, c2, 0.5 + 0.5 * sin(uTime * 1.6 + uOffset));

        float alpha = uActive * (mask * 0.22 * pulse + ring * 0.18);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

