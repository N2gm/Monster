import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

/**
 * The signature motion (loader film, hero intro, ribbon slicing) always runs, even when the OS
 * "reduce animations" setting is on. Append ?reduce-motion to the URL to get the calm version.
 */
export const reducedMotion = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('reduce-motion')

export const isCoarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

/** phones, tablets and low-core / low-memory machines start on the lighter render path */
export const weakDevice =
  typeof navigator !== 'undefined' &&
  (isCoarse || (navigator.hardwareConcurrency || 8) <= 4 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8) <= 4)

/** render-resolution cap for WebGL canvases: sharp on capable machines, light elsewhere */
export const gpuPixelRatio = () => Math.min(window.devicePixelRatio || 1, weakDevice ? 1.1 : 1.5)

let lenis: Lenis | null = null

export function initSmoothScroll() {
  if (lenis) return lenis
  lenis = new Lenis({
    // lerp-based inertia glides more evenly than a fixed duration
    lerp: reducedMotion ? 1 : 0.075,
    smoothWheel: !reducedMotion,
    wheelMultiplier: 0.9,
    touchMultiplier: 1.4,
  })
  ScrollTrigger.config({ ignoreMobileResize: true })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis?.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
  return lenis
}

export const getLenis = () => lenis

export function scrollToY(y: number, duration = 1.4) {
  if (lenis) lenis.scrollTo(y, { duration: reducedMotion ? 0 : duration, force: true })
  else window.scrollTo({ top: y })
}

export function scrollToEl(el: Element | null, offset = 0) {
  if (!el) return
  const y = el.getBoundingClientRect().top + window.scrollY + offset
  scrollToY(y)
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** remap v from [a,b] into 0..1 */
export const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a))
export const smooth = (t: number) => t * t * (3 - 2 * t)
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

export { gsap, ScrollTrigger }
