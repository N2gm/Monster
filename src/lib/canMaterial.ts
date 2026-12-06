import * as THREE from 'three'

/** Yaw (radians) at which the printed claw faces the camera. */
export const FRONT_YAW = 0.1

export type CanUniforms = {
  uTint: { value: THREE.Color }
  uTintAmt: { value: number }
  uBare: { value: number }
  uSub: { value: number }
  uSubColor: { value: THREE.Color }
  uWet: { value: number }
  uTime: { value: number }
}

/**
 * Clones the GLB material and injects a few uniforms:
 *  - uTint / uTintAmt: recolors the saturated (green claw) areas into a flavor color
 *  - uBare: blends the printed label toward bare aluminium (Exploded View)
 *  - uSub / uSubColor: tints the can as it sinks into liquid (Scroll-driven Object Descent)
 *  - uWet / uTime: procedural condensation — beaded droplets, sliding drops and a cold mist
 */
export function makeCanMaterial(src: THREE.Material) {
  const mat = (src as THREE.MeshStandardMaterial).clone()
  const uniforms: CanUniforms = {
    uTint: { value: new THREE.Color('#9dff1e') },
    uTintAmt: { value: 1 },
    uBare: { value: 0 },
    uSub: { value: 0 },
    uSubColor: { value: new THREE.Color('#3f9a00') },
    uWet: { value: 0 },
    uTime: { value: 0 },
  }
  mat.envMapIntensity = 1.35
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vObjPos; varying vec3 vObjN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vObjPos = position; vObjN = objectNormal;`)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uTint; uniform float uTintAmt; uniform float uBare; uniform float uSub; uniform vec3 uSubColor;
        uniform float uWet; uniform float uTime;
        varying vec3 vObjPos; varying vec3 vObjN;
        float wHash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
        // xy: dome slope, z: coverage, w: refractive rim
        // tw (out): per-drop twinkle 0..1 for the specular glint
        vec4 wDrops(vec2 p, float cells, float seed, float density, out float tw){
          vec2 g = p * cells;
          vec2 id = floor(g);
          vec2 f = fract(g) - 0.5;
          float h = wHash(id + seed);
          vec2 o = (vec2(wHash(id + seed + 1.7), wHash(id + seed + 4.3)) - 0.5) * 0.5;
          float r = mix(0.16, 0.36, wHash(id + seed + 9.1)) * step(1.0 - density, h);
          // condensation breathes: each bead slowly swells and recedes on its own phase
          float ph = wHash(id + seed + 5.9) * 6.2832;
          r *= mix(0.8, 1.0, 0.5 + 0.5 * sin(uTime * 0.45 + ph));
          // light catches each bead at a different moment
          tw = pow(0.5 + 0.5 * sin(uTime * 1.7 + ph * 1.9), 3.0);
          vec2 d = f - o;
          d.y *= d.y < 0.0 ? 0.82 : 1.12; // gravity: drops sag, fuller at the bottom
          float l = length(d);
          float m = 1.0 - smoothstep(r * 0.78, r, l);
          float rim = smoothstep(r * 0.5, r, l) * m;
          return vec4(d / max(r, 1e-3) * m, m, rim);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec4 wetD = vec4(0.0);
        float wetMist = 0.0;
        float wetTw = 0.0;
        if (uWet > 0.001) {
          float side = 1.0 - smoothstep(0.55, 0.85, abs(normalize(vObjN).y));
          float rad = length(vObjPos.xz);
          vec2 cp = vec2(atan(vObjPos.z, vObjPos.x) * rad, vObjPos.y);
          float tA, tB, tC;
          vec4 dA = wDrops(cp, 46.0, 0.0, 0.47, tA);
          vec4 dB = wDrops(cp + 3.1, 19.0, 7.0, 0.34, tB);
          // a few heavy drops slowly run down the can
          vec4 dC = wDrops(cp + vec2(0.0, uTime * 0.035), 9.0, 21.0, 0.2, tC);
          vec4 dd = dA;
          wetTw = tA;
          if (dB.z > dd.z) { dd = dB; wetTw = tB; }
          if (dC.z > dd.z) { dd = dC; wetTw = tC; }
          wetD = dd * side * uWet;
          // fine cold mist between the beads
          wetMist = side * uWet * (0.55 + 0.45 * wHash(floor(cp * 120.0))) * (1.0 - dd.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.82 + vec3(0.05), wetMist * 0.35);
          diffuseColor.rgb *= 1.0 - wetD.w * 0.35;
        }
        {
          vec3 c = diffuseColor.rgb;
          float mx = max(c.r, max(c.g, c.b));
          float mn = min(c.r, min(c.g, c.b));
          float sat = (mx - mn) / max(mx, 1e-3);
          float green = smoothstep(0.28, 0.6, sat) * smoothstep(0.0, 0.06, c.g - max(c.r, c.b) * 0.92) * smoothstep(0.04, 0.12, mx);
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          vec3 tinted = uTint * (0.25 + lum * 1.5);
          c = mix(c, tinted, green * uTintAmt);
          c += uTint * 0.035 * uTintAmt * (1.0 - green);
          c = mix(c, vec3(0.74, 0.77, 0.76) * (0.75 + lum * 0.5), uBare);
          diffuseColor.rgb = c;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, min(1.0, roughnessFactor + 0.25), wetMist * 0.6);
        roughnessFactor = mix(roughnessFactor, 0.03, wetD.z);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = normalize(normal + vec3(wetD.xy * 1.1, 0.0));`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        gl_FragColor.rgb += vec3(1.0, 1.0, 0.96) * pow(max(dot(wetD.xy, vec2(-0.5, 0.6)), 0.0), 6.0) * wetD.z * (0.25 + 1.1 * wetTw);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uSubColor * (0.6 + 0.4 * gl_FragColor.g), uSub);`,
      )
  }
  mat.customProgramCacheKey = () => 'monster-can'
  ;(mat.userData as { u: CanUniforms }).u = uniforms
  return { mat, u: uniforms }
}

export function setupStudio(renderer: THREE.WebGLRenderer, scene: THREE.Scene, rim = '#9dff1e') {
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const pmrem = new THREE.PMREMGenerator(renderer)
  // Imported lazily via the shared module cache
  const env = makeEnv()
  scene.environment = pmrem.fromScene(env, 0.04).texture
  env.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.geometry.dispose()
      ;(m.material as THREE.Material).dispose()
    }
  })
  pmrem.dispose()

  const key = new THREE.DirectionalLight('#ffffff', 2.2)
  key.position.set(-3, 4, 5)
  const rimL = new THREE.DirectionalLight(rim, 5)
  rimL.position.set(4, 2, -3)
  const rimL2 = new THREE.DirectionalLight(rim, 2.4)
  rimL2.position.set(-4, -1, -2)
  const amb = new THREE.AmbientLight('#ffffff', 0.25)
  scene.add(key, rimL, rimL2, amb)
  return { key, rim: rimL, rim2: rimL2 }
}

/** Dark studio box with a couple of emissive panels — gives the metal something to reflect. */
function makeEnv() {
  const s = new THREE.Scene()
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(10, 10, 10),
    new THREE.MeshBasicMaterial({ color: '#0a0b0a', side: THREE.BackSide }),
  )
  s.add(room)
  const panel = (w: number, h: number, color: string, intensity: number, pos: number[], rotY = 0) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
    )
    m.position.set(pos[0], pos[1], pos[2])
    m.rotation.y = rotY
    s.add(m)
  }
  panel(3, 6, '#ffffff', 3.2, [-4.5, 1, 1], Math.PI / 2)
  panel(2, 6, '#f2f6ee', 2.0, [4.5, 0.5, -1], -Math.PI / 2)
  panel(6, 1.2, '#ffffff', 1.6, [0, 4.8, 0])
  panel(4, 3, '#dfe6da', 0.9, [0, 0, -4.8])
  return s
}
