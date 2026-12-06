import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { FLAVORS } from '../data/flavors'
import { FRONT_YAW, makeCanMaterial, setupStudio } from './canMaterial'

export const MODEL_URL = '/models/can.glb'
const MODEL_BYTES_FALLBACK = 7168764

export const HERO_IMAGES = [
  '/img/hero-backdrop.webp',
  '/img/splash.webp',
  '/img/wordmark.webp',
  '/img/ice-0.webp',
  '/img/ice-1.webp',
  '/img/ice-2.webp',
  '/img/ice-3.webp',
  '/img/ice-4.webp',
  '/img/ice-5.webp',
]
export const STORY_IMAGES = ['moto', 'gamer', 'skate', 'snow', 'rally', 'bmx'].map((n) => `/img/${n}.webp`)

export const SEQUENCE_FRAMES = 72

type Store = {
  can: THREE.Mesh | null
  sequence: ImageBitmap[]
  flavorCans: Record<string, string>
  fallback: boolean
}

export const store: Store = { can: null, sequence: [], flavorCans: {}, fallback: false }

export type Progress = { value: number; label: string }

const WEIGHTS = { model: 0.46, images: 0.14, fonts: 0.04, decode: 0.08, bake: 0.28 }
type Task = keyof typeof WEIGHTS

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

/**
 * Real loading pipeline. Every percent shown on the loader maps to actual work:
 * streaming the GLB, decoding images, waiting on fonts, parsing/uploading the model
 * and baking flavor renders + the 360° image sequence from the model.
 */
export async function loadAll(onProgress: (p: Progress) => void, gate: Promise<void> = Promise.resolve()) {
  const done: Record<Task, number> = { model: 0, images: 0, fonts: 0, decode: 0, bake: 0 }
  let label = 'Streaming can model'
  const emit = () => {
    const value = (Object.keys(WEIGHTS) as Task[]).reduce((s, k) => s + WEIGHTS[k] * done[k], 0)
    onProgress({ value: Math.min(1, value), label })
  }

  const modelP = fetchWithProgress(MODEL_URL, (f) => {
    done.model = f
    emit()
  }).catch(() => null)

  const all = [...HERO_IMAGES, ...STORY_IMAGES]
  let imgCount = 0
  const imagesP = Promise.all(
    all.map((src) =>
      new Promise<void>((res) => {
        const img = new Image()
        img.onload = img.onerror = () => res()
        img.src = src
        img.decode?.().catch(() => {})
      }).then(() => {
        imgCount++
        done.images = imgCount / all.length
        emit()
      }),
    ),
  )
  const fontsP = (document.fonts?.ready ?? Promise.resolve()).then(() => {
    done.fonts = 1
    emit()
  })

  const buf = await modelP
  await Promise.all([imagesP, fontsP])
  // decoding + baking are the heavy steps; the caller decides when they may start
  await gate

  if (!buf || !hasWebGL()) {
    store.fallback = true
    done.model = done.decode = done.bake = 1
    label = 'Ready'
    emit()
    return
  }

  label = 'Decoding textures'
  emit()
  try {
    const gltf = await new GLTFLoader().parseAsync(buf, '')
    let mesh: THREE.Mesh | null = null
    gltf.scene.traverse((o) => {
      if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh
    })
    store.can = mesh
    done.decode = 1
    emit()
    await nextFrame()
    await bake((f, l) => {
      done.bake = f
      label = l
      emit()
    })
  } catch (e) {
    console.warn('Can model failed, falling back to image layer', e)
    store.fallback = true
  }
  done.decode = done.bake = 1
  label = 'Ready'
  emit()
}

async function fetchWithProgress(url: string, onP: (f: number) => void) {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error('model fetch failed')
  const total = Number(res.headers.get('content-length')) || MODEL_BYTES_FALLBACK
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let got = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    got += value.length
    onP(Math.min(0.999, got / total))
  }
  const out = new Uint8Array(got)
  let o = 0
  for (const c of chunks) {
    out.set(c, o)
    o += c.length
  }
  onP(1)
  return out.buffer
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/** Renders the GLB offscreen into flavor stills and a full turntable sequence. */
async function bake(onP: (f: number, label: string) => void) {
  const src = store.can!
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  const scene = new THREE.Scene()
  const lights = setupStudio(renderer, scene)
  const { mat, u } = makeCanMaterial(src.material as THREE.Material)
  const mesh = new THREE.Mesh(src.geometry, mat)
  const pivot = new THREE.Group()
  pivot.add(mesh)
  scene.add(pivot)
  const camera = new THREE.PerspectiveCamera(20, 2 / 3, 0.1, 50)
  camera.position.set(0, 0.55, 8.2)
  camera.lookAt(0, 0, 0)

  const total = FLAVORS.length + SEQUENCE_FRAMES
  let n = 0

  // Flavor stills
  renderer.setSize(560, 840, false)
  pivot.rotation.set(0.06, FRONT_YAW - 0.22, 0)
  for (const f of FLAVORS) {
    u.uTint.value.set(f.color)
    u.uTintAmt.value = 1
    lights.rim.color.set(f.color)
    lights.rim2.color.set(f.color)
    renderer.render(scene, camera)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.92))
    if (blob) store.flavorCans[f.id] = URL.createObjectURL(blob)
    n++
    onP(n / total, `Painting ${f.name}`)
    await nextFrame()
  }

  // 360° Image Sequence
  u.uTint.value.set('#9dff1e')
  lights.rim.color.set('#9dff1e')
  lights.rim2.color.set('#9dff1e')
  renderer.setSize(520, 780, false)
  camera.position.set(0, 0.35, 8.2)
  camera.lookAt(0, 0, 0)
  const frames: ImageBitmap[] = []
  for (let i = 0; i < SEQUENCE_FRAMES; i++) {
    pivot.rotation.set(0.04, FRONT_YAW + (i / SEQUENCE_FRAMES) * Math.PI * 2, 0)
    renderer.render(scene, camera)
    frames.push(await createImageBitmap(canvas))
    n++
    if (i % 3 === 2) {
      onP(n / total, `Baking 360° frames ${i + 1}/${SEQUENCE_FRAMES}`)
      await nextFrame()
    }
  }
  store.sequence = frames
  mat.dispose()
  renderer.dispose()
  renderer.forceContextLoss()
  onP(1, 'Ready')
}
