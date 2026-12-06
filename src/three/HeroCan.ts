import * as THREE from 'three'
import { store } from '../lib/assets'
import { FRONT_YAW, makeCanMaterial, setupStudio, type CanUniforms } from '../lib/canMaterial'
export { FRONT_YAW }

const NOISE = /* glsl */ `
  #ifndef OCT
  #define OCT 4
  #endif
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p){
    float v = 0.0, a = 0.5;
    for (int i = 0; i < OCT; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
    return v;
  }
`

/** Drifting volumetric smoke — full-screen, domain-warped fbm. */
function smokeMaterial(front: boolean) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uOpacity: { value: 0 },
      uBase: { value: new THREE.Vector2(0.66, 0.2) },
      uFront: { value: front ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAspect, uOpacity, uFront; uniform vec2 uBase;
      varying vec2 vUv;
      ${NOISE}
      void main(){
        vec2 uv = vUv;
        vec2 p = vec2(uv.x * uAspect, uv.y) * (uFront > 0.5 ? 3.2 : 2.0);
        float t = uTime * 0.06;
        vec2 q = vec2(fbm(p + vec2(t * 1.7, t * 0.35)), fbm(p + vec2(5.2, 1.3) - vec2(t * 1.1, -t * 0.2)));
        float n = fbm(p + 2.6 * q + vec2(-t * 2.2, t * 0.5));
        float d = smoothstep(0.38, 0.92, n);
        float m;
        if (uFront > 0.5) {
          m = exp(-pow((uv.y - uBase.y) / 0.085, 2.0)) * (1.0 - smoothstep(0.08, 0.5, abs(uv.x - uBase.x)));
        } else {
          m = smoothstep(0.22, 0.9, uv.x) * (0.3 + 0.7 * smoothstep(1.0, 0.2, uv.y)) + 0.35 * smoothstep(0.5, 0.0, uv.y);
        }
        vec3 col = mix(vec3(0.16, 0.38, 0.02), vec3(0.78, 1.0, 0.42), n);
        gl_FragColor = vec4(col, clamp(d * m * uOpacity, 0.0, 1.0));
      }
    `,
  })
}

export const MAX_CUTS = 4

/**
 * Carbonated liquid ribbon that genuinely wraps the can: real 3D geometry in the can's tilt
 * space, depth-tested against the can so the rear pass hides behind it. It crosses the front
 * only below the claw/wordmark and up at the lid, keeping the logo clear.
 */
function ribbonGeometry() {
  const N = 260
  const M = 8
  const a0 = Math.PI / 2 - 0.75 // starts beside the can, swings across the front low down
  const a1 = Math.PI / 2 + Math.PI * 2 + 0.55 // one full turn: back through the middle, front again at the lid
  const y0 = -0.86
  const y1 = 1.02
  const pos: number[] = []
  const nor: number[] = []
  const uvs: number[] = []
  const idx: number[] = []
  const T = new THREE.Vector3()
  const R = new THREE.Vector3()
  const B = new THREE.Vector3()
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const a = a0 + (a1 - a0) * t
    // ease the climb so the front crossings stay low and high, the rear pass covers the middle
    const e = t - Math.sin(t * Math.PI * 2) * 0.09
    const y = y0 + (y1 - y0) * e
    const r = 0.56 + Math.sin(t * Math.PI) * 0.06 + Math.sin(t * Math.PI * 5) * 0.015
    const cx = Math.cos(a) * r
    const cz = Math.sin(a) * r
    const da = a1 - a0
    T.set(-Math.sin(a) * r * da, (y1 - y0) * (1 - Math.cos(t * Math.PI * 2) * 0.09 * Math.PI * 2), Math.cos(a) * r * da).normalize()
    R.set(Math.cos(a), 0, Math.sin(a))
    B.crossVectors(T, R).normalize()
    const width = 0.17 * (0.45 + 0.55 * Math.sin(t * Math.PI))
    for (let j = 0; j <= M; j++) {
      const sv = j / M - 0.5
      const bulge = 0.025 * (1 - 4 * sv * sv) // rounded, rope-like cross-section
      pos.push(cx + B.x * width * sv + R.x * bulge, y + B.y * width * sv, cz + B.z * width * sv + R.z * bulge)
      nor.push(R.x, R.y, R.z)
      uvs.push(t, j / M)
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j
      const b = a + M + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

function ribbonMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uReveal: { value: 1 },
      uMouse: { value: new THREE.Vector2(-9, -9) },
      uStr: { value: 0 },
      uCutU: { value: new Array(MAX_CUTS).fill(-9) },
      uCutS: { value: new Array(MAX_CUTS).fill(0) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vView;
      void main(){
        vUv = uv;
        vec3 p = position;
        vec3 radial = normalize(vec3(p.x, 0.0, p.z));
        // liquid breathing travelling along the stream
        p += radial * (sin(uv.x * 26.0 - uTime * 3.2) * 0.012 + sin(uv.x * 9.0 + uTime * 1.6) * 0.016);
        p.y += sin(uv.x * 14.0 - uTime * 2.3) * 0.012;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vView = -mv.xyz;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOpacity, uReveal, uStr;
      uniform vec2 uMouse;
      uniform float uCutU[${MAX_CUTS}];
      uniform float uCutS[${MAX_CUTS}];
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vView;
      ${NOISE}
      void main(){
        float u = vUv.x;
        float v = vUv.y;
        // slices sever the stream; the two ends recoil and the gap heals
        float gap = 0.0;
        float rim = 0.0;
        for (int i = 0; i < ${MAX_CUTS}; i++) {
          float s = uCutS[i];
          if (s <= 0.001) continue;
          float d = abs(u - uCutU[i]);
          float w = 0.006 + 0.028 * s;
          gap = max(gap, (1.0 - smoothstep(w * 0.55, w, d)) * s);
          rim = max(rim, (1.0 - smoothstep(w, w * 2.2, d)) * s);
        }
        // the cursor thins the stream where it touches
        float md = abs(u - uMouse.x);
        float hover = exp(-md * md / 0.0009) * uStr;
        float across = abs(v - 0.5) * 2.0;
        float edge = 1.0 - hover * 0.55;
        float body = 1.0 - smoothstep(edge * 0.8, edge, across + noise(vec2(u * 60.0 - uTime * 2.0, v * 3.0)) * 0.12);
        float ends = smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.9, u);
        float rev = 1.0 - smoothstep(uReveal * 1.12 - 0.1, uReveal * 1.12, u);
        float cyl = sqrt(max(0.0, 1.0 - across * across));
        vec3 N = normalize(vN);
        vec3 V = normalize(vView);
        float fres = pow(1.0 - abs(dot(N, V)), 2.0);
        vec3 deep = vec3(0.26, 0.58, 0.02);
        vec3 lite = vec3(0.82, 1.0, 0.38);
        vec3 col = mix(deep, lite, 0.3 + 0.55 * cyl);
        // specular spine + glints flowing along the stream
        col += vec3(1.0, 1.0, 0.92) * smoothstep(0.16, 0.0, abs(v - 0.3)) * 0.4;
        float streak = smoothstep(0.86, 1.0, sin(u * 70.0 - uTime * 5.0 + v * 2.5) * 0.5 + 0.5) * smoothstep(0.5, 0.1, abs(v - 0.32));
        col += vec3(1.0) * streak * 0.5;
        col += lite * fres * 0.35;
        // carbonation travelling inside
        vec2 g = vec2(u * 150.0 - uTime * 4.0, v * 7.0);
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float bub = smoothstep(0.22, 0.04, length(f - (vec2(hash(id), hash(id + 3.1)) - 0.5) * 0.4)) * step(0.8, hash(id + 7.0));
        col += bub * 0.55 * cyl;
        col += vec3(0.85, 1.0, 0.55) * rim * (1.0 - gap) * 0.8;
        float a = body * ends * rev * (1.0 - gap) * uOpacity * (0.7 + 0.28 * cyl);
        if (a < 0.003) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
  })
}

export type CanPose = {
  cx: number
  cy: number
  heightPx: number
  rotZ: number
  yaw: number
  pitch: number
  sub: number
}

export type SplashState = {
  opacity: number
  reveal: number
  spin: number
  scale: number
  mouse: THREE.Vector2
  str: number
}

export class HeroCan {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100)
  root = new THREE.Group()
  tilt = new THREE.Group()
  spin = new THREE.Group()
  u: CanUniforms
  ribbon: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  canMesh: THREE.Mesh
  smoke: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  fog: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  raycaster = new THREE.Raycaster()
  w = 1
  h = 1
  upp = 1

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    this.renderer.setClearColor(0x000000, 0)
    setupStudio(this.renderer, this.scene)
    const src = store.can!
    const { mat, u } = makeCanMaterial(src.material as THREE.Material)
    this.u = u
    // condensation: the hero can is ice-cold and beaded with water
    u.uWet.value = 1
    const mesh = new THREE.Mesh(src.geometry, mat)
    this.canMesh = mesh
    this.spin.add(mesh)
    this.tilt.add(this.spin)
    this.root.add(this.tilt)
    this.scene.add(this.root)

    // the carbonated stream lives in the can's tilt space so it wraps it for real
    this.ribbon = new THREE.Mesh(ribbonGeometry(), ribbonMaterial())
    this.ribbon.renderOrder = 2
    this.tilt.add(this.ribbon)

    const quad = new THREE.PlaneGeometry(2, 2)
    this.smoke = new THREE.Mesh(quad, smokeMaterial(false))
    this.smoke.frustumCulled = false
    this.smoke.renderOrder = -10
    this.fog = new THREE.Mesh(quad, smokeMaterial(true))
    this.fog.frustumCulled = false
    this.fog.renderOrder = 10
    this.scene.add(this.smoke, this.fog)

    this.camera.position.set(0, 0, 12)
    this.camera.lookAt(0, 0, 0)
  }

  resize(w: number, h: number) {
    this.w = w
    this.h = h
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const visH = 2 * 12 * Math.tan(THREE.MathUtils.degToRad(12))
    this.upp = visH / h
    this.smoke.material.uniforms.uAspect.value = w / h
    this.fog.material.uniforms.uAspect.value = w / h
  }

  private toWorld(px: number, py: number) {
    return { x: (px - this.w / 2) * this.upp, y: -(py - this.h / 2) * this.upp }
  }

  /** q: 1 high … 0.5 low. Lowers render resolution and smoke detail on slow devices. */
  setQuality(q: number) {
    const cap = q >= 1 ? 1.5 : q >= 0.7 ? 1.1 : 0.85
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap))
    this.renderer.setSize(this.w, this.h, false)
    const oct = q >= 1 ? 4 : 3
    for (const m of [this.smoke.material, this.fog.material]) {
      if (m.defines?.OCT === oct) continue
      m.defines = { ...m.defines, OCT: oct }
      m.needsUpdate = true
    }
  }

  setCuts(cuts: { a: { x: number; y: number }; b: { x: number; y: number } }[], strength: (i: number) => number) {
    const un = this.ribbon.material.uniforms
    for (let i = 0; i < MAX_CUTS; i++) {
      const c = cuts[i]
      un.uCutS.value[i] = c ? strength(i) : 0
      if (c) un.uCutU.value[i] = (c.a.x + c.b.x) / 2
    }
  }

  setPose(p: CanPose) {
    const s = (p.heightPx * this.upp) / 1.9
    const w = this.toWorld(p.cx, p.cy)
    this.root.position.set(w.x, w.y, 0)
    this.root.scale.setScalar(s)
    this.tilt.rotation.set(p.pitch, 0, p.rotZ)
    this.spin.rotation.y = FRONT_YAW + p.yaw
    this.u.uSub.value = p.sub
  }

  setSplash(s: SplashState, time: number) {
    const m = this.ribbon
    m.rotation.set(0, s.spin, 0)
    m.scale.setScalar(s.scale)
    const un = m.material.uniforms
    un.uTime.value = time
    un.uOpacity.value = s.opacity
    un.uReveal.value = s.reveal
    un.uMouse.value.copy(s.mouse)
    un.uStr.value = s.str
    m.visible = s.opacity > 0.001 && s.reveal > 0.001
  }

  setAtmosphere(time: number, smoke: number, fog: number, baseUv: THREE.Vector2) {
    this.smoke.material.uniforms.uTime.value = time
    this.smoke.material.uniforms.uOpacity.value = smoke
    this.fog.material.uniforms.uTime.value = time + 40
    this.fog.material.uniforms.uOpacity.value = fog
    this.fog.material.uniforms.uBase.value.copy(baseUv)
    this.smoke.visible = smoke > 0.001
    this.fog.visible = fog > 0.001
  }

  /** UV on the stream under the cursor — only where the liquid is actually visible (not behind the can) */
  hitSplash(px: number, py: number) {
    if (!this.ribbon.visible) return null
    const ndc = new THREE.Vector2((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    const hit = this.raycaster.intersectObject(this.ribbon, false)[0]
    if (!hit?.uv) return null
    const v = Math.abs(hit.uv.y - 0.5) * 2
    if (v > 0.85) return null
    const occl = this.raycaster.intersectObject(this.canMesh, false)[0]
    if (occl && occl.distance < hit.distance) return null
    return hit.uv
  }

  setWet(v: number) {
    this.u.uWet.value = v
  }

  render() {
    this.u.uTime.value = performance.now() / 1000
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.renderer.dispose()
  }
}
