import * as THREE from 'three'
import { store } from '../lib/assets'
import { makeCanMaterial, setupStudio, type CanUniforms } from '../lib/canMaterial'
import { CLAW_PATHS } from '../components/ClawMark'
import { FRONT_YAW } from './HeroCan'
import { gpuPixelRatio } from '../lib/motion'

const R = 0.386
const CUT_TOP = 0.7
const CUT_MID = -0.05

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function labelTexture() {
  const W = 2048
  const H = 820
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  const bg = g.createLinearGradient(0, 0, W, 0)
  bg.addColorStop(0, '#060706')
  bg.addColorStop(0.5, '#141713')
  bg.addColorStop(1, '#060706')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  g.globalAlpha = 0.05
  for (let y = 0; y < H; y += 3) {
    g.fillStyle = y % 6 ? '#fff' : '#000'
    g.fillRect(0, y, W, 1)
  }
  g.globalAlpha = 1
  // claw
  g.save()
  g.translate(W / 2 - 170, 70)
  g.scale(2.9, 2.9)
  g.fillStyle = '#9dff1e'
  g.shadowColor = '#9dff1e'
  g.shadowBlur = 18
  CLAW_PATHS.forEach((d) => g.fill(new Path2D(d)))
  g.restore()
  g.fillStyle = '#eef2e8'
  g.font = '150px Anton, Impact, sans-serif'
  g.textAlign = 'center'
  g.fillText('MONSTER', W / 2, 640)
  g.fillStyle = '#9dff1e'
  g.font = '600 46px "Chakra Petch", sans-serif'
  ;(g as unknown as { letterSpacing: string }).letterSpacing = '30px'
  g.fillText('ENERGY', W / 2 + 15, 720)
  g.fillStyle = 'rgba(255,255,255,0.35)'
  g.font = '500 22px "JetBrains Mono", monospace'
  ;(g as unknown as { letterSpacing: string }).letterSpacing = '6px'
  g.fillText('UNOFFICIAL CONCEPT · LABEL LAYER', W * 0.18, 400)
  g.fillText('UNLEASH THE BEAST', W * 0.82, 400)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export class ExplodedCan {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100)
  group = new THREE.Group()
  parts: { mesh: THREE.Mesh; u: CanUniforms; planes: THREE.Plane[] }[] = []
  caps: THREE.Mesh[] = []
  rings: THREE.Mesh[] = []
  sleeve: THREE.Mesh
  sleeveBase: Float32Array
  sleeveW = Math.PI * 2 * 0.398
  halo: THREE.Mesh
  offsets = { lid: 0, up: 0, low: 0 }

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(gpuPixelRatio())
    this.renderer.localClippingEnabled = true
    setupStudio(this.renderer, this.scene)
    this.scene.add(this.group)
    const src = store.can!

    const mk = (planes: THREE.Plane[]) => {
      const { mat, u } = makeCanMaterial(src.material as THREE.Material)
      mat.clippingPlanes = planes
      mat.side = THREE.DoubleSide
      const mesh = new THREE.Mesh(src.geometry, mat)
      mesh.rotation.y = FRONT_YAW
      this.group.add(mesh)
      this.parts.push({ mesh, u, planes })
    }
    mk([new THREE.Plane(new THREE.Vector3(0, 1, 0), -CUT_TOP)])
    mk([new THREE.Plane(new THREE.Vector3(0, 1, 0), -CUT_MID), new THREE.Plane(new THREE.Vector3(0, -1, 0), CUT_TOP)])
    mk([new THREE.Plane(new THREE.Vector3(0, -1, 0), CUT_MID)])

    const capMat = new THREE.MeshStandardMaterial({ color: '#1a1d19', metalness: 0.9, roughness: 0.35 })
    const ringMat = new THREE.MeshBasicMaterial({ color: '#9dff1e', toneMapped: false })
    for (let i = 0; i < 4; i++) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(R - 0.004, 64), capMat)
      cap.rotation.x = i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2
      this.group.add(cap)
      this.caps.push(cap)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.002, 0.005, 8, 128), ringMat)
      ring.rotation.x = Math.PI / 2
      this.group.add(ring)
      this.rings.push(ring)
    }

    const sg = new THREE.PlaneGeometry(this.sleeveW, 1.2, 128, 1)
    this.sleeveBase = (sg.attributes.position.array as Float32Array).slice()
    this.sleeve = new THREE.Mesh(
      sg,
      new THREE.MeshStandardMaterial({ map: labelTexture(), metalness: 0.35, roughness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0 }),
    )
    this.scene.add(this.sleeve)

    this.halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.012, 12, 160),
      new THREE.MeshBasicMaterial({ color: '#9dff1e', toneMapped: false, transparent: true, opacity: 0 }),
    )
    this.halo.rotation.x = Math.PI / 2 - 0.25
    this.scene.add(this.halo)

    this.camera.position.set(0, 0.9, 7.2)
    this.camera.lookAt(0, 0.05, 0)
  }

  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // keep the whole exploded assembly in frame on narrow screens
    this.camera.position.z = w / h < 0.8 ? 11 : 7.2
    this.camera.updateProjectionMatrix()
  }

  setAccent(hex: string) {
    ;(this.rings[0].material as THREE.MeshBasicMaterial).color.set(hex)
    ;(this.halo.material as THREE.MeshBasicMaterial).color.set(hex)
  }

  /** Exploded View, fully scroll-reversible: everything derives from p. */
  update(p: number, t: number, mobile: boolean) {
    const peel = range(p, 0.06, 0.18)
    const slide = ease(range(p, 0.18, 0.46))
    const split = ease(range(p, 0.3, 0.6))
    const lid = split * 0.62
    const up = split * 0.2
    const low = -split * 0.34
    this.offsets = { lid, up, low }

    this.group.rotation.y = t * 0.25 + p * 1.2
    this.parts.forEach((part, i) => {
      const off = i === 0 ? lid : i === 1 ? up : low
      part.mesh.position.y = off
      part.u.uBare.value = peel
      if (i === 0) part.planes[0].constant = -(CUT_TOP + off)
      if (i === 1) {
        part.planes[0].constant = -(CUT_MID + off)
        part.planes[1].constant = CUT_TOP + off
      }
      if (i === 2) part.planes[0].constant = CUT_MID + off
    })
    // caps & rings: [lid bottom, upper top, upper bottom, lower top]
    const ys = [CUT_TOP + lid, CUT_TOP + up, CUT_MID + up, CUT_MID + low]
    const vis = range(split, 0.02, 0.12)
    ys.forEach((y, i) => {
      this.caps[i].position.y = y
      this.caps[i].visible = vis > 0
      this.rings[i].position.y = y
      this.rings[i].scale.setScalar(Math.max(0.001, vis))
    })

    // label sleeve: materialises over the body, slides out and unrolls
    const mat = this.sleeve.material as THREE.MeshStandardMaterial
    mat.opacity = peel
    this.sleeve.visible = peel > 0.001
    const bend = 1 - slide * 0.86
    const pos = this.sleeve.geometry.attributes.position as THREE.BufferAttribute
    const arr = pos.array as Float32Array
    const Rb = this.sleeveW / (Math.PI * 2 * Math.max(bend, 0.0001))
    for (let i = 0; i < arr.length; i += 3) {
      const u = this.sleeveBase[i]
      const th = u / Rb
      arr[i] = Rb * Math.sin(th)
      arr[i + 2] = -Rb * (1 - Math.cos(th))
    }
    pos.needsUpdate = true
    this.sleeve.geometry.computeVertexNormals()
    const sx = mobile ? 0 : 1.55
    const sy = mobile ? -1.55 : 0.1
    this.sleeve.position.set(sx * slide, 0.06 + (sy - 0.06) * slide + up * (1 - slide), 0.398 + (0.5 - 0.398) * slide)
    this.sleeve.rotation.set(0, -0.3 * slide, mobile ? 0 : 0.06 * slide)
    this.sleeve.scale.setScalar(1 - slide * (mobile ? 0.35 : 0.12))

    // closing pulse: the halo lights up once
    const pulse = range(p, 0.86, 0.94)
    const fall = range(p, 0.94, 1)
    const hm = this.halo.material as THREE.MeshBasicMaterial
    hm.opacity = pulse * (1 - fall * 0.65)
    this.halo.scale.setScalar(0.85 + pulse * 0.25)
    this.halo.position.y = (CUT_MID + up + CUT_TOP + up) / 2
    this.renderer.toneMappingExposure = 1.05 + Math.sin(Math.PI * pulse) * 0.5 * (1 - fall)
  }

  project(v: THREE.Vector3, w: number, h: number) {
    const q = v.clone().applyMatrix4(this.group.matrixWorld).project(this.camera)
    return { x: (q.x * 0.5 + 0.5) * w, y: (-q.y * 0.5 + 0.5) * h }
  }

  render() {
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.renderer.dispose()
  }
}
