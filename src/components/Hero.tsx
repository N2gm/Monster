import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap, ScrollTrigger, clamp, lerp, range, smooth, easeInOut, reducedMotion, isCoarse, weakDevice, scrollToEl } from '../lib/motion'
import { store } from '../lib/assets'
import * as THREE from 'three'
import { HeroCan } from '../three/HeroCan'
import { CLAW_PATHS } from './ClawMark'
import { IconArrow, SOCIALS } from './icons'
import { LiquidFx, Slicer, drawSprite, drawStreak, getSprites, type Slice } from './heroFx'
import { navSync } from '../lib/navSync'

const REST_ROT = -0.26
const LIQUID_BOTTOM = '#4cb000'

type Layout = {
  vw: number
  vh: number
  mobile: boolean
  bx: number
  by: number
  bw: number
  bh: number
  baseX: number
  baseY: number
  u: number
}

function computeLayout(): Layout {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const mobile = vw < 768
  const bh = mobile ? vh * 0.8 : Math.max(vh, (vw * 9) / 16) * 1.08
  const bw = (bh * 16) / 9
  const baseX = mobile ? vw * 0.5 : vw * 0.665
  const baseY = mobile ? vh * 0.88 : vh * 0.8
  return {
    vw,
    vh,
    mobile,
    bw,
    bh,
    baseX,
    baseY,
    bx: baseX - 0.655 * bw,
    by: baseY - 0.47 * bh,
    u: mobile ? Math.min(vh * 0.38, vw * 0.92) : Math.min(vh * 0.62, bh * 0.58),
  }
}

// positions relative to the can base, in can-height units
// depth of field: the nearer the cube, the sharper; distant ones soften but stay readable
const ICE = [
  { i: 2, dx: -0.74, dy: -0.16, s: 0.3, front: true, r: -16, blur: 0, near: true },
  { i: 0, dx: 0.62, dy: -0.8, s: 0.15, front: true, r: 12, blur: 0.3 },
  { i: 3, dx: 0.74, dy: -0.3, s: 0.13, front: true, r: -8, blur: 0.5 },
  { i: 5, dx: -0.5, dy: -0.62, s: 0.12, front: true, r: -26, blur: 0.8 },
  { i: 1, dx: -0.34, dy: -1.02, s: 0.1, front: false, r: -18, blur: 1.4 },
  { i: 4, dx: 0.98, dy: -0.98, s: 0.09, front: false, r: 22, blur: 1.8 },
  { i: 2, dx: -0.6, dy: -0.62, s: 0.08, front: false, r: 30, blur: 2.2 },
]
const ROCKS = [
  { dx: 1.12, dy: -0.5, s: 0.13, r: 18, pts: '10,0 70,8 100,46 78,92 22,100 0,52' },
  { dx: -0.74, dy: -0.88, s: 0.06, r: -30, pts: '0,20 60,0 100,40 70,100 14,80' },
  { dx: 0.36, dy: -1.14, s: 0.05, r: 40, pts: '20,0 100,24 80,100 0,70' },
  { dx: 1.28, dy: -1.08, s: 0.07, r: -12, pts: '0,30 50,0 100,30 90,90 30,100' },
]

const bell = (x: number) => Math.sin(Math.PI * clamp(x))

function idleYaw(t: number) {
  const ph = t % 13
  const sway = Math.sin(t * 0.55) * 0.14
  if (ph < 9.5) return sway
  return sway + easeInOut((ph - 9.5) / 3.5) * Math.PI * 2
}

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; a: number }

export function Hero({ start }: { start: boolean }) {
  const [L, setL] = useState<Layout>(() => computeLayout())
  const Lref = useRef(L)
  Lref.current = L
  const sectionRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const glCanvas = useRef<HTMLCanvasElement>(null)
  const fxCanvas = useRef<HTMLCanvasElement>(null)
  const fallbackImg = useRef<HTMLImageElement>(null)
  const backRef = useRef<HTMLDivElement>(null)
  const frontRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLImageElement>(null)
  const beamRef = useRef<HTMLDivElement>(null)
  const pourFade = useRef<HTMLDivElement[]>([])
  const fadeRef = (el: HTMLDivElement | null) => {
    if (el && !pourFade.current.includes(el)) pourFade.current.push(el)
  }
  const laserRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const wordRef = useRef<HTMLImageElement>(null)
  const brushRef = useRef<HTMLSpanElement>(null)
  const socialRef = useRef<HTMLDivElement>(null)
  const arcRef = useRef<HTMLDivElement>(null)
  const arcFill = useRef<SVGPathElement>(null)
  const arcLine = useRef<SVGPathElement>(null)
  const tiltBtn = useRef<HTMLButtonElement>(null)
  const bloomRef = useRef<HTMLDivElement>(null)
  const [needsTilt, setNeedsTilt] = useState(false)
  const startRef = useRef(start)
  startRef.current = start

  const S = useRef({
    p: 0,
    ps: 0,
    mx: 0,
    my: 0,
    mxs: 0,
    mys: 0,
    orient: null as number | null,
    // intro state (film replica)
    rise: reducedMotion ? 0 : 1,
    spinX: 0,
    tiltX: 0,
    reveal: reducedMotion ? 1 : 0,
    splashSpin: 0,
    splashScale: 1,
    smoke: reducedMotion ? 1 : 0,
    land: 0,
    blur: 0,
    // raw pointer for the ribbon interaction
    px: -9999,
    py: -9999,
    lpx: -9999,
    lpy: -9999,
    touch: 0,
    ptype: 'mouse',
    spd: 0,
    mouseUv: new THREE.Vector2(-9, -9),
    embers: [] as Particle[],
    pinEnd: 0,
    bursts: [] as Particle[],
    ambient: [] as Particle[],
    splash: [] as Particle[],
  })

  // ---------- layout ----------
  useEffect(() => {
    const on = () => setL(computeLayout())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  // ---------- pointer / orientation ----------
  useEffect(() => {
    const st = S.current
    const onMove = (e: PointerEvent) => {
      st.px = e.clientX
      st.py = e.clientY
      st.ptype = e.pointerType
      if (e.pointerType === 'touch') return
      st.mx = (e.clientX / window.innerWidth) * 2 - 1
      st.my = (e.clientY / window.innerHeight) * 2 - 1
    }
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null) return
      st.orient = clamp(e.gamma / 30, -1, 1)
    }
    window.addEventListener('pointermove', onMove)
    if (isCoarse) {
      const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
      if (DOE && typeof DOE.requestPermission === 'function') setNeedsTilt(true)
      else window.addEventListener('deviceorientation', onOrient)
    }
    ;(window as unknown as { __heroOrient: typeof onOrient }).__heroOrient = onOrient
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('deviceorientation', onOrient)
    }
  }, [])

  const requestTilt = async () => {
    const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
    try {
      const res = await DOE.requestPermission?.()
      if (res === 'granted') {
        window.addEventListener('deviceorientation', (window as unknown as { __heroOrient: (e: DeviceOrientationEvent) => void }).__heroOrient)
      }
    } catch {
      /* stays on the self-driven turn */
    }
    setNeedsTilt(false)
  }

  // ---------- pin: Pour Scroll → Liquid Fill → Object Descent ----------
  useLayoutEffect(() => {
    const section = sectionRef.current!
    const st = S.current
    const trig = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: () => `+=${window.innerHeight * (window.innerWidth < 768 ? 3.2 : 4)}`,
      pin: true,
      anticipatePin: 1,
      onUpdate: (self) => {
        st.p = self.progress
      },
      onRefresh: (self) => {
        st.pinEnd = self.end
      },
    })
    return () => trig.kill()
  }, [])

  // ---------- intro (replicates the reference film) ----------
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      if (reducedMotion) return
      gsap.set(backRef.current, { opacity: 0 })
      gsap.set(backdropRef.current, { yPercent: 4, scale: 1.06 })
      gsap.set(laserRef.current, { scaleX: 0, opacity: 1, transformOrigin: '0% 50%' })
      gsap.set(bloomRef.current, { opacity: 0, scale: 0.3 })
      gsap.set(frontRef.current!.querySelectorAll('[data-pop]'), { opacity: 0 })
      gsap.set(backRef.current!.querySelectorAll('[data-pop]'), { opacity: 0 })
      gsap.set(textRef.current!.querySelectorAll('[data-stagger]'), { opacity: 0, y: 26 })
      gsap.set(textRef.current!.querySelector('[data-line]'), { scaleX: 0 })
      gsap.set(wordRef.current, { clipPath: brushClip(-0.12) })
      gsap.set(socialRef.current, { opacity: 0, y: 14 })
    })
    return () => ctx.revert()
  }, [])

  useEffect(() => {
    if (!start || reducedMotion) return
    const st = S.current
    const Lc = Lref.current
    const stage = stageRef.current!
    // the loader splits open along the laser row; the set boots behind it
    const tl = gsap.timeline()
    const brush = { x: -0.12 }
    const glitch = () => {
      // the RGB-split filter repaints the whole stage — keep it for capable machines only
      if (!weakDevice) stage.classList.add('glitch')
      gsap
        .timeline({ onComplete: () => stage.classList.remove('glitch') })
        .to(stage, { x: -7, skewX: 1.6, duration: 0.04 })
        .to(stage, { x: 6, skewX: -1.2, duration: 0.04 })
        .to(stage, { x: -3, skewX: 0.6, duration: 0.05 })
        .to(stage, { x: 0, skewX: 0, duration: 0.06 })
    }
    const shake = () => {
      const o = { k: 1 }
      gsap.to(o, {
        k: 0,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: () => {
          stage.style.translate = `${(Math.random() - 0.5) * 16 * o.k}px ${(Math.random() - 0.5) * 12 * o.k}px`
        },
        onComplete: () => {
          stage.style.translate = ''
        },
      })
    }
    // timings follow the reference film beat for beat; the loader's green split opens the scene
    tl.to(bloomRef.current, { opacity: 1, scale: 1, duration: 0.5, ease: 'power2.out' }, 0.2)
      // the set is already lit as the loader's green split opens onto it (opacity only — compositor-friendly)
      .to(backRef.current, { opacity: 1, duration: 0.7, ease: 'power2.out' }, 0)
      .to(bloomRef.current, { opacity: 0.4, duration: 0.9 }, 1.0)
      // 0.75 — rocks rise, smoke rolls in
      .to(backdropRef.current, { yPercent: 0, scale: 1, duration: 1.3, ease: 'power3.out' }, 0.75)
      .to(st, { smoke: 1, duration: 1.8, ease: 'power1.out' }, 0.8)
      // 1.00 — the can rises from behind the rock with a spin and settles tilted (on show by 1.25)
      .fromTo(st, { rise: 1, spinX: Math.PI * 2.5, tiltX: 0.6 }, { rise: 0, spinX: 0, tiltX: 0, duration: 0.8, ease: 'back.out(1.25)' }, 1.0)
      .fromTo(st, { blur: 5 }, { blur: 0, duration: 0.5, ease: 'power2.out' }, 1.0)
      // 2.00 — burst: droplets, ice and rocks blow out
      .add(() => {
        burst(st, Lc)
        shake()
        glitch()
      }, 2.0)
      .to(st, { land: 1, duration: 0.1, ease: 'power2.out', yoyo: true, repeat: 1 }, 2.0)
      .to(beamRef.current, { filter: 'brightness(2.2)', duration: 0.1, yoyo: true, repeat: 1 }, 2.0)
      // the carbonated stream spirals up and wraps the can
      .fromTo(st, { reveal: 0, splashSpin: -1.4, splashScale: 0.6 }, { reveal: 1, splashSpin: 0, splashScale: 1, duration: 1.5, ease: 'expo.out' }, 2.02)
      // HUD hands over to the copy
    const pops = [...backRef.current!.querySelectorAll<HTMLElement>('[data-pop]'), ...frontRef.current!.querySelectorAll<HTMLElement>('[data-pop]')]
    pops.forEach((el, i) => {
      const dx = Number(el.dataset.dx || 0) * Lc.u
      const dy = Number(el.dataset.dy || 0) * Lc.u
      tl.fromTo(
        el,
        { opacity: 0, x: -dx * 0.85, y: -dy * 0.6 - Lc.u * 0.3, scale: 0.2, rotation: el.dataset.splash ? -40 : i % 2 ? 160 : -160 },
        { opacity: 1, x: 0, y: 0, scale: 1, rotation: 0, duration: el.dataset.splash ? 1.3 : 1.2, ease: 'expo.out' },
        2.03 + (el.dataset.splash ? 0 : i * 0.035),
      )
    })
    // copy
    const tx = textRef.current!
    tl.to(tx.querySelector('[data-line]'), { scaleX: 1, duration: 0.8, ease: 'power3.out' }, 2.15)
      .to(
        brush,
        {
          x: 1.12,
          duration: 1.4,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (wordRef.current) wordRef.current.style.clipPath = brushClip(brush.x)
            if (brushRef.current) {
              brushRef.current.style.left = `${brush.x * 100}%`
              brushRef.current.style.opacity = String(bell(brush.x) * 0.9)
            }
          },
        },
        2.3,
      )
      .to(tx.querySelectorAll('[data-stagger]'), { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12 }, 2.2)
      .to(socialRef.current, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, 3.1)
    // idle float for debris
    const floats: gsap.core.Tween[] = []
    stageRef.current!.querySelectorAll<HTMLElement>('[data-float]').forEach((el, i) => {
      floats.push(
        gsap.to(el, {
          y: `+=${8 + (i % 3) * 5}`,
          rotation: `+=${i % 2 ? 8 : -8}`,
          duration: 2.6 + (i % 4) * 0.5,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: -1,
          delay: 3.6 + i * 0.15,
        }),
      )
    })
    // the whole set keeps breathing: slow camera push on the backdrop, pulsing light
    floats.push(gsap.to(backdropRef.current, { scale: 1.045, duration: 9, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 3.2 }))
    floats.push(gsap.to(beamRef.current, { opacity: 0.72, duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 3.4 }))
    floats.push(gsap.to(bloomRef.current, { scale: 1.12, opacity: 0.28, duration: 3.4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 3.5 }))
    return () => {
      tl.kill()
      floats.forEach((f) => f.kill())
    }
  }, [start])

  // ---------- render loop ----------
  useEffect(() => {
    const st = S.current
    let can: HeroCan | null = null
    if (!store.fallback && store.can && glCanvas.current) can = new HeroCan(glCanvas.current)
    const fx = fxCanvas.current!
    const ctx = fx.getContext('2d')!
    // while the section fills, the can is lifted above the navbar; it goes home afterwards
    const glEl = glCanvas.current
    const glHome = glEl?.parentElement ?? null
    const glNext = glEl?.nextSibling ?? null
    const liftLayer = document.createElement('div')
    liftLayer.className = 'pointer-events-none fixed inset-0 z-[55]'
    liftLayer.setAttribute('aria-hidden', 'true')
    document.body.appendChild(liftLayer)
    let lifted = false
    const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 72
    const fxl = new LiquidFx()
    const slicer = new Slicer()
    // adaptive quality: start lower on weak hardware, step down further if frames run long
    let q = weakDevice ? 0.7 : 1
    let ema = 16
    let slowFor = 0
    let liveSince = 0
    let dpr = 1
    let lastW = 0
    let lastH = 0
    let raf = 0
    let prevT = performance.now()

    const resize = () => {
      const { vw, vh } = Lref.current
      dpr = Math.min(window.devicePixelRatio, q >= 1 ? 1.5 : q >= 0.7 ? 1.15 : 0.85)
      fx.width = Math.round(vw * dpr)
      fx.height = Math.round(vh * dpr)
      can?.resize(vw, vh)
      can?.setQuality(q)
      lastW = vw
      lastH = vh
      fxl.resize(vw, vh, Lref.current.u / 560, q)
    }

    const onSlice = (slice: Slice, Lc: Layout) => {
      const { sx, sy, ex, ey } = slice
      const dx = ex - sx
      const dy = ey - sy
      const d = Math.hypot(dx, dy) || 1
      const nx = -dy / d
      const ny = dx / d
      const sc = Lc.u / 560
      // the liquid sprays out of both lips of the cut
      const n = Math.round(24 * q)
      for (let i = 0; i < n && st.splash.length < 220; i++) {
        const f = Math.random()
        const side = i % 2 ? 1 : -1
        const sp = (120 + Math.random() * 380) * sc
        const along = (60 + Math.random() * 260) * sc
        st.splash.push({
          x: sx + dx * f,
          y: sy + dy * f,
          vx: nx * side * sp + (dx / d) * along,
          vy: ny * side * sp + (dy / d) * along - 120 * sc,
          life: 0,
          max: 0.45 + Math.random() * 0.55,
          r: 0.5 + Math.random() ** 2 * 2,
          a: 1,
        })
      }
    }

    const pose = (p: number, t: number, Lc: Layout) => {
      const { vw, vh, baseX, baseY, u, mobile } = Lc
      const pointer = st.orient ?? 0
      let rotZ = REST_ROT + Math.sin(t * 0.6) * 0.015
      let h = u * (1 + Math.sin(t * 1.3) * 0.012) * (1 - st.land * 0.03)
      const ax = -Math.sin(rotZ)
      const ay = -Math.cos(rotZ)
      let cx = baseX + ax * h * 0.49
      let cy = baseY + ay * h * 0.49 + st.rise * u * 1.08 + st.land * u * 0.015
      rotZ += st.tiltX
      let yaw = idleYaw(t) + pointer * 0.55 + st.spinX
      let pitch = 0.07
      // open + pour
      const a = smooth(range(p, 0.0, 0.12))
      const lift = smooth(range(p, 0.28, 0.56))
      const px = mobile ? vw * 0.66 : vw * 0.6
      const py = lerp(vh * 0.38, vh * 0.28, lift)
      cx = lerp(cx, px, a)
      cy = lerp(cy, py, a)
      rotZ = lerp(rotZ, 2.02, a)
      h *= lerp(1, mobile ? 0.9 : 0.8, a)
      yaw = lerp(yaw, -0.25 + Math.sin(t * 0.8) * 0.06, a)
      pitch = lerp(pitch, 0.05, a)
      // close
      const c = smooth(range(p, 0.6, 0.68))
      rotZ = lerp(rotZ, 0.06, c)
      cx = lerp(cx, vw * 0.52, c)
      cy = lerp(cy, vh * 0.3, c)
      // descent into the green
      const d = easeInOut(range(p, 0.68, 0.95))
      cx = lerp(cx, vw * 0.5, d)
      cy = lerp(cy, vh * 0.58, d)
      h *= lerp(1, 0.32, d)
      yaw += d * Math.PI * 2
      rotZ = lerp(rotZ, -0.1, d)
      return { cx, cy, h, rotZ, yaw, pitch }
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const Lc = Lref.current
      if (Lc.vw !== lastW || Lc.vh !== lastH) resize()
      const raw = now - prevT
      const dt = Math.min(0.05, raw / 1000)
      prevT = now
      const t = now / 1000
      // stop drawing once the hero is well off-screen
      if (st.pinEnd && window.scrollY > st.pinEnd + Lc.vh * 1.4) {
        navSync.water = null
        return
      }
      if (startRef.current && !liveSince) liveSince = t
      if (liveSince && t - liveSince > 2.5 && raw < 250 && q > 0.5) {
        ema += (raw - ema) * 0.05
        slowFor = ema > 25 ? slowFor + raw / 1000 : 0
        if (slowFor > 1.5) {
          q = q >= 1 ? 0.7 : 0.5
          slowFor = 0
          ema = 16
          resize()
        }
      }

      st.ps += (st.p - st.ps) * (reducedMotion ? 1 : 0.16)
      const p = st.ps
      st.mxs += (st.mx - st.mxs) * 0.06
      st.mys += (st.my - st.mys) * 0.06
      // slow handheld camera drift layered on top of the pointer parallax
      const live = startRef.current && !reducedMotion ? 1 : 0
      const dX = Math.sin(t * 0.23) * 0.32 * live + Math.sin(t * 0.61) * 0.06 * live
      const dY = Math.cos(t * 0.19) * 0.24 * live
      // the set never follows the mouse — only a slow handheld camera drift
      const camX = dX
      const camY = dY
      stageRef.current?.style.setProperty('--mx', camX.toFixed(4))
      stageRef.current?.style.setProperty('--my', camY.toFixed(4))
      const rest = 1 - range(p, 0, 0.1)
      const offX = -camX * 28 * rest
      const offY = -camY * 17 * rest

      const P = pose(p, t, Lc)
      P.cx += offX
      P.cy += offY
      const sub = smooth(range(p, 0.8, 0.94)) * 0.82
      const onTop = p > 0.05
      const fadeN = 1 - range(p, 0, 0.045)
      if (can) {
        can.setPose({ cx: P.cx, cy: P.cy, heightPx: P.h, rotZ: P.rotZ, yaw: P.yaw, pitch: P.pitch, sub })
        // carbonated ribbon: hit-test the cursor and let it part the liquid
        const hit = fadeN > 0.5 && st.reveal > 0.6 ? can.hitSplash(st.px, st.py) : null
        const mvx = st.lpx < -9000 ? 0 : st.px - st.lpx
        const mvy = st.lpy < -9000 ? 0 : st.py - st.lpy
        const speed = Math.hypot(mvx, mvy) / Math.max(dt, 0.001)
        st.lpx = st.px
        st.lpy = st.py
        st.spd += (speed - st.spd) * 0.5
        if (hit) st.mouseUv.copy(hit)
        const target = hit ? clamp(0.45 + speed * 0.0016) : 0
        st.touch += (target - st.touch) * (target > st.touch ? 0.2 : 0.06)
        if (hit && speed > 260 && Math.random() < 0.7) {
          const sc = Lc.u / 560
          for (let i = 0; i < 2; i++)
            st.splash.push({
              x: st.px,
              y: st.py,
              vx: mvx / Math.max(dt, 0.001) * 0.35 + (Math.random() - 0.5) * 160 * sc,
              vy: mvy / Math.max(dt, 0.001) * 0.35 - (80 + Math.random() * 220) * sc,
              life: 0,
              max: 0.5 + Math.random() * 0.5,
              r: 1.2 + Math.random() * 2.6,
              a: 1,
            })
        }
        const rcx = Lc.baseX + -Math.sin(REST_ROT) * Lc.u * 0.49 + offX
        const rcy = Lc.baseY + -Math.cos(REST_ROT) * Lc.u * 0.49 + offY
        // Fruit-Ninja style slicing (mouse / pen — touch drags are reserved for scrolling)
        slicer.track(t, st.px, st.py)
        const canSlice = !!hit && st.reveal > 0.9 && st.ptype !== 'touch' && !reducedMotion
        if (canSlice && st.spd > 850) slicer.extend(hit!, st.px, st.py)
        else if (slicer.stroke) {
          const res = slicer.finish(t, Lc.u)
          if (res) onSlice(res, Lc)
        }
        can.setCuts(slicer.cuts, (i) => slicer.cutStrength(t, i))
        can.setSplash(
          {
            opacity: fadeN,
            reveal: st.reveal,
            spin: st.splashSpin,
            scale: st.splashScale * (1 + Math.sin(t * 1.1) * 0.012),
            mouse: st.mouseUv,
            str: st.touch,
          },
          t,
        )
        can.setAtmosphere(t, st.smoke * 0.55 * fadeN, st.smoke * 0.6 * fadeN * clamp(st.reveal * 2), new THREE.Vector2(Lc.baseX / Lc.vw, 1 - Lc.baseY / Lc.vh))
        can.render()
        const el = glCanvas.current!
        const want = p > 0.02 && p < 0.66
        const ext = Math.abs(Math.cos(P.rotZ)) * P.h * 0.5 + Math.abs(Math.sin(P.rotZ)) * P.h * 0.2
        const clear = P.cy - ext > navH + 6
        if (want !== lifted && clear && glHome) {
          const over = want
          lifted = over
          if (over) liftLayer.appendChild(el)
          else glHome.insertBefore(el, glNext)
        }
        el.style.zIndex = onTop ? '6' : '2'
        el.style.filter = st.blur > 0.05 ? `blur(${st.blur}px)` : ''
        el.style.opacity = String(1 - smooth(range(p, 0.9, 1)) * 0.5)
      } else if (fallbackImg.current) {
        const el = fallbackImg.current
        el.style.height = `${P.h * 1.08}px`
        el.style.transform = `translate(${P.cx}px, ${P.cy}px) translate(-50%,-50%) rotate(${-P.rotZ}rad)`
        el.style.zIndex = onTop ? '6' : '2'
        el.style.filter = sub > 0 ? `sepia(1) hue-rotate(40deg) saturate(${1 + sub * 3}) brightness(${1 - sub * 0.3})` : ''
      }
      // front debris + text dissolve as the pour begins
      const fade = String(fadeN)
      if (frontRef.current) frontRef.current.style.opacity = fade
      pourFade.current.forEach((el) => (el.style.opacity = fade))
      if (arcRef.current) arcRef.current.style.opacity = p > 0.62 ? '1' : '0'
      if (stageRef.current) stageRef.current.style.backgroundColor = p > 0.64 ? LIQUID_BOTTOM : '#050605'
      // curved wipe flattens as the hero leaves
      if (st.pinEnd && arcFill.current && arcLine.current) {
        const e = clamp((window.scrollY - st.pinEnd) / Lc.vh)
        const depth = lerp(96, 26, e)
        arcFill.current.setAttribute('d', `M0 0 H100 V4 Q50 ${depth} 0 4 Z`)
        arcLine.current.setAttribute('d', `M100 4 Q50 ${depth} 0 4`)
      }

      drawFx(ctx, dpr, Lc, p, t, dt, P)
    }

    const drawFx = (g: CanvasRenderingContext2D, k: number, Lc: Layout, p: number, t: number, dt: number, P: ReturnType<typeof pose>) => {
      const { vw, vh, u } = Lc
      const SP = getSprites()
      g.setTransform(k, 0, 0, k, 0, 0)
      g.clearRect(0, 0, vw, vh)
      const scale = u / 560

      // ambient droplets around the can
      const ambientOn = startRef.current && p < 0.12 && !reducedMotion
      if (ambientOn && st.ambient.length < 40 * q && Math.random() < 0.5) {
        const ang = Math.random() * Math.PI * 2
        const rr = u * (0.35 + Math.random() * 0.45)
        st.ambient.push({ x: P.cx + Math.cos(ang) * rr, y: P.cy + Math.sin(ang) * rr * 1.2, vx: (Math.random() - 0.5) * 12, vy: -8 - Math.random() * 18, life: 0, max: 2.5 + Math.random() * 2, r: 0.8 + Math.random() * 2.2, a: 0.5 + Math.random() * 0.5 })
      }
      const fadeAmb = 1 - range(p, 0.02, 0.1)
      g.globalCompositeOperation = 'source-over'
      stepParticles(st.ambient, dt, 0)
      for (const a of st.ambient) {
        const al = Math.sin((a.life / a.max) * Math.PI) * a.a * fadeAmb
        drawDrop(g, a.x, a.y, a.r * scale * 1.6, al)
      }
      // embers drifting through the set — glow sprites instead of shadowBlur
      if (ambientOn && st.embers.length < 56 * q && Math.random() < 0.6) {
        st.embers.push({ x: vw * (0.3 + Math.random() * 0.75), y: vh * (0.55 + Math.random() * 0.5), vx: 6 + Math.random() * 22, vy: -(14 + Math.random() * 36), life: 0, max: 4 + Math.random() * 4, r: 0.6 + Math.random() * 1.6, a: 0.4 + Math.random() * 0.6 })
      }
      stepParticles(st.embers, dt, 0)
      for (const e of st.embers) {
        const al = Math.sin((e.life / e.max) * Math.PI) * e.a * fadeAmb * (0.6 + 0.4 * Math.sin(t * 9 + e.x))
        drawSprite(g, SP.glow, e.x + Math.sin(t + e.y * 0.01) * 6, e.y, e.r * 4.2, al)
      }
      stepParticles(st.bursts, dt, 900 * scale)
      for (const b of st.bursts) drawStreak(g, k, b.x, b.y, b.vx, b.vy, b.r * scale * 1.6, (1 - b.life / b.max) * fadeAmb)
      g.setTransform(k, 0, 0, k, 0, 0)

      // ---- liquid ----
      const level = smooth(range(p, 0.1, 0.62)) * 1.12
      const flow = range(p, 0.08, 0.14)
      const ax = -Math.sin(P.rotZ)
      const ay = -Math.cos(P.rotZ)
      const mouthX = P.cx + ax * P.h * 0.47
      const mouthY = P.cy + ay * P.h * 0.47
      const baseY = vh * (1 - level)
      const agit = (5 + 8 * flow * (1 - range(p, 0.5, 0.62))) * Math.max(0.7, scale * 1.3)
      const swell = (x: number) =>
        baseY + Math.sin(x * 0.012 + t * 1.8) * agit + Math.sin(x * 0.027 - t * 2.6) * agit * 0.5 + Math.sin(x * 0.061 + t * 4.1) * agit * 0.18
      const pouring = flow > 0 && p < 0.62
      let impactX = -9999
      let impactW = 0
      // once the rising liquid swallows the mouth, the pour can't spray — it bubbles
      const submerged = pouring && level > 0.001 && mouthY > swell(mouthX) + 4
      if (submerged) fxl.submergedPour(mouthX, mouthY, ax, ay, flow)
      if (pouring && !submerged) {
        const hit = fxl.drawStream(g, { mouthX, mouthY, ax, ay, flow, level, t, scale, vh, surfaceAt: swell })
        impactX = hit.impactX
        impactW = hit.impactW
      }
      const ix = impactX
      const surfaceAt = (x: number) => {
        let y = swell(x)
        if (ix > -9000) {
          const d = Math.abs(x - ix)
          // crater under the jet + rings running outward along the surface
          y -= 16 * scale * flow * Math.exp(-((d / (70 * scale)) ** 2))
          y += Math.sin(d * 0.06 - t * 11) * 5 * scale * flow * Math.exp(-d / (190 * scale))
        }
        return y
      }
      if (ix > -9000) {
        // spray: mostly fine droplets, a few heavier ones, thrown in a narrow crown
        if (st.splash.length < 160 * q) {
          for (let i = 0; i < 3; i++) {
            const big = Math.random() < 0.15
            const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.6
            const sp = (big ? 160 + Math.random() * 180 : 220 + Math.random() * 380) * scale
            st.splash.push({ x: ix + (Math.random() - 0.5) * impactW * 1.6, y: surfaceAt(ix), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, max: 0.35 + Math.random() * 0.45, r: big ? 1.6 + Math.random() * 1.2 : 0.45 + Math.random() * 0.9, a: 1 })
          }
        }
        fxl.pop(ix + (Math.random() - 0.5) * impactW * 2, (Math.random() - 0.5) * 220 * scale)
      }

      // publish the waterline so the navbar can submerge along it
      if (level > 0.001) {
        const past = st.pinEnd ? Math.max(0, window.scrollY - st.pinEnd) : 0
        const depth = lerp(96, 26, clamp(past / vh))
        const arcH = vh * 0.26
        const arcOn = p > 0.62
        navSync.water = (x: number) => {
          const u = clamp(x / vw)
          const bottom = vh - past + (arcOn ? arcH * (0.04 + (2 * u * (1 - u) * (depth - 4)) / 100) : 0)
          return [surfaceAt(x) - past, bottom]
        }
      } else navSync.water = null

      if (level > 0.001) {
        fxl.drawLiquid(g, {
          vw,
          vh,
          t,
          dt,
          scale,
          baseY,
          flow: pouring ? flow : 0,
          impactX: ix,
          impactW,
          surfaceAt,
        })
      }

      // spray from the pour impact and from slices
      stepParticles(st.splash, dt, 1400 * scale)
      for (const s of st.splash) drawStreak(g, k, s.x, s.y, s.vx, s.vy, s.r * scale * 1.5, 1 - s.life / s.max)
      g.setTransform(k, 0, 0, k, 0, 0)

      // claw scratches + blade trail on top of everything
      if (p < 0.08) slicer.draw(g, scale, t)
    }

    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      navSync.water = null
      if (lifted && glEl && glHome) glHome.insertBefore(glEl, glNext)
      liftLayer.remove()
      can?.dispose()
    }
  }, [])

  const u = L.u
  const at = (dx: number, dy: number, s: number): React.CSSProperties => ({
    left: L.baseX + dx * u,
    top: L.baseY + dy * u,
    width: s * u,
  })
  const canCx = L.baseX + -Math.sin(REST_ROT) * u * 0.49
  const canCy = L.baseY + -Math.cos(REST_ROT) * u * 0.49
  const par = (d: number): React.CSSProperties => ({
    transform: `translate3d(calc(var(--mx) * ${-d}px), calc(var(--my) * ${-d * 0.6}px), 0)`,
  })

  return (
    <section ref={sectionRef} id="home" className="relative z-20 h-[100svh] w-full" aria-label="Monster Energy">
      <div ref={stageRef} className="absolute inset-0 overflow-hidden bg-void" style={{ ['--mx' as string]: 0, ['--my' as string]: 0 }}>
        {/* ---------- back group ---------- */}
        <div ref={backRef} className="absolute inset-0 z-[1]">
          <div className="absolute inset-0" style={par(10)}>
            <img
              ref={backdropRef}
              src="/img/hero-backdrop.webp"
              alt=""
              className="absolute max-w-none select-none"
              style={{
                left: L.bx,
                top: L.by,
                width: L.bw,
                height: L.bh,
                maskImage: 'linear-gradient(to bottom, transparent 0%, #000 26%)',
                WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 26%)',
              }}
            />
          </div>
          {/* claw-shaped light beam */}
          <div className="absolute inset-0 mix-blend-screen opacity-80" style={par(22)}>
            <div
              ref={beamRef}
              className="absolute"
              style={{
                left: canCx - u * 0.75,
                top: canCy - u * 1.05,
                width: u * 1.9,
                height: u * 2.1,
                transform: 'rotate(9deg)',
                maskImage: 'linear-gradient(to bottom, #000 30%, transparent 92%)',
                WebkitMaskImage: 'linear-gradient(to bottom, #000 30%, transparent 92%)',
              }}
            >
              <div className="absolute inset-[-10%] rounded-full bg-[radial-gradient(closest-side,rgba(157,255,30,0.22),transparent)] blur-2xl" />
              <svg viewBox="0 0 120 140" className="absolute inset-0 h-full w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="beam-g" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#d8ff9a" />
                    <stop offset="0.5" stopColor="#9dff1e" />
                    <stop offset="1" stopColor="#4cb000" />
                  </linearGradient>
                  <filter id="beam-blur" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="5" />
                  </filter>
                </defs>
                <g filter="url(#beam-blur)" opacity="0.55">
                  {CLAW_PATHS.map((d) => (
                    <path key={d} d={d} fill="url(#beam-g)" />
                  ))}
                </g>
                <g opacity="0.16">
                  {CLAW_PATHS.map((d) => (
                    <path key={d} d={d} fill="url(#beam-g)" />
                  ))}
                </g>
              </svg>
            </div>
          </div>
          {/* splash behind the can (WebGL ribbon replaces it when the model is available) */}
          {store.fallback && (
          <div ref={fadeRef} className="absolute inset-0" style={par(30)}>
            <img
              data-pop
              data-splash="1"
              src="/img/splash.webp"
              alt=""
              className="absolute max-w-none select-none"
              style={{ left: canCx - u * 0.55, top: canCy - u * 0.82, width: u * 1.1, height: u * 1.65, transform: 'rotate(15deg)', opacity: 0.95 }}
            />
          </div>
          )}
          {/* far debris */}
          <div ref={fadeRef} className="absolute inset-0" style={par(40)}>
            {ICE.filter((c) => !c.front).map((c) => (
              <div key={`b${c.i}`} data-pop data-dx={c.dx} data-dy={c.dy} className="absolute -translate-x-1/2 -translate-y-1/2" style={at(c.dx, c.dy, c.s)}>
                <img data-float src={`/img/ice-${c.i}.webp`} alt="" className="w-full select-none" style={{ rotate: `${c.r}deg`, filter: c.blur ? `blur(${c.blur}px)` : undefined }} />
              </div>
            ))}
            {ROCKS.map((r, i) => (
              <div key={i} data-pop data-dx={r.dx} data-dy={r.dy} className="absolute -translate-x-1/2 -translate-y-1/2" style={at(r.dx, r.dy, r.s)}>
                <svg data-float viewBox="0 0 100 100" className="w-full overflow-visible" style={{ rotate: `${r.r}deg` }} aria-hidden="true">
                  <defs>
                    <linearGradient id={`rk${i}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#2a2e28" />
                      <stop offset="0.6" stopColor="#0b0c0b" />
                    </linearGradient>
                  </defs>
                  <polygon points={r.pts} fill={`url(#rk${i})`} stroke="#9dff1e" strokeOpacity="0.55" strokeWidth="2" />
                </svg>
              </div>
            ))}
          </div>
          {/* contact shadow + water glow */}
          <div
            className="absolute rounded-[50%] bg-[radial-gradient(closest-side,rgba(157,255,30,0.4),transparent)] mix-blend-screen blur-md"
            style={{ left: L.baseX - u * 0.9, top: L.baseY - u * 0.02, width: u * 1.8, height: u * 0.16 }}
          />
          <div
            className="absolute rounded-[50%] bg-[radial-gradient(closest-side,rgba(0,0,0,0.85),transparent)]"
            style={{ left: L.baseX - u * 0.28, top: L.baseY - u * 0.05, width: u * 0.56, height: u * 0.1 }}
          />
        </div>

        {/* green laser line that opens the scene */}
        <div
          ref={laserRef}
          className="pointer-events-none absolute inset-x-0 z-[3] h-[2px] origin-left bg-lime opacity-0 shadow-[0_0_24px_4px_rgba(157,255,30,0.8)]"
          style={{ top: '50%' }}
        />

        {/* glow that blooms where the light rig ignites */}
        <div
          ref={bloomRef}
          className="pointer-events-none absolute z-[1] rounded-full mix-blend-screen blur-2xl"
          style={{
            left: canCx - u * 0.75,
            top: canCy - u * 0.75,
            width: u * 1.5,
            height: u * 1.5,
            background: 'radial-gradient(closest-side, rgba(157,255,30,0.55), rgba(157,255,30,0.12) 55%, transparent)',
          }}
        />


        {/* ---------- the can ---------- */}
        <canvas ref={glCanvas} className="pointer-events-none absolute inset-0 z-[2] h-full w-full" aria-hidden="true" />
        {store.fallback && (
          <img
            ref={fallbackImg}
            src="/img/can-fallback.webp"
            alt=""
            className="pointer-events-none absolute left-0 top-0 z-[2] max-w-none"
            style={{ maskImage: 'radial-gradient(ellipse 46% 50% at 50% 50%, #000 70%, transparent)' }}
          />
        )}

        {/* ---------- front group ---------- */}
        <div ref={frontRef} className="pointer-events-none absolute inset-0 z-[3]">
          {store.fallback && (
          <div className="absolute inset-0" style={par(36)}>
            <img
              data-pop
              data-splash="1"
              src="/img/splash.webp"
              alt=""
              className="absolute max-w-none select-none"
              style={{
                left: canCx - u * 0.55,
                top: canCy - u * 0.82,
                width: u * 1.1,
                height: u * 1.65,
                transform: 'rotate(15deg)',
                maskImage: 'linear-gradient(to bottom, transparent 48%, #000 66%)',
                WebkitMaskImage: 'linear-gradient(to bottom, transparent 48%, #000 66%)',
              }}
            />
          </div>
          )}
          <div className="absolute inset-0" style={par(60)}>
            {ICE.filter((c) => c.front).map((c) => (
              <div key={`f${c.i}`} data-pop data-dx={c.dx} data-dy={c.dy} className="absolute -translate-x-1/2 -translate-y-1/2" style={at(c.dx, c.dy, c.s)}>
                <img
                  data-float
                  src={`/img/ice-${c.i}.webp`}
                  alt=""
                  className="w-full select-none"
                  style={{
                    rotate: `${c.r}deg`,
                    filter: c.near ? 'drop-shadow(0 14px 22px rgba(0,0,0,0.5)) brightness(1.08) contrast(1.06)' : c.blur ? `blur(${c.blur}px)` : undefined,
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* ---------- copy ---------- */}
        <div
          ref={textRef}
          className="absolute z-[4] left-[6vw] right-[6vw] top-[calc(var(--nav-h)+3.5vh)] md:right-auto md:left-[7vw] md:top-1/2 md:w-[44vw] md:-translate-y-[46%]"
        >
          <div className="flex items-center gap-4">
            <span data-line className="block h-px w-14 origin-left accent-bg md:w-20" />
            <span data-stagger className="eyebrow text-white/85">
              Unleash the beast
            </span>
          </div>
          <h1 className="sr-only">Monster Energy</h1>
          <div className="relative mt-4 md:mt-6" aria-hidden="true">
            <img ref={wordRef} src="/img/wordmark.webp" alt="" className="w-full max-w-[680px] select-none" draggable={false} />
            <span
              ref={brushRef}
              className="pointer-events-none absolute top-[-6%] h-[112%] w-[5%] -translate-x-1/2 -skew-x-12 opacity-0 blur-md"
              style={{ background: 'linear-gradient(to bottom, transparent, rgba(220,255,160,0.95), transparent)' }}
            />
          </div>
          <p data-stagger className="mt-5 font-ui text-[13px] font-medium italic tracking-[0.38em] md:mt-7 md:text-[15px]">
            {['MORE', 'ENERGY.', 'MORE', 'LIFE.'].map((w, i) => (
              <span key={i} className={i % 2 ? 'accent-text' : 'text-white'}>
                {w}{' '}
              </span>
            ))}
          </p>
          <div data-stagger className="mt-7 md:mt-10">
            <a
              href="#flavors"
              onClick={(e) => {
                e.preventDefault()
                scrollToEl(document.getElementById('flavors-anchor'))
              }}
              className="btn-hex group"
            >
              <span className="sweep" />
              <span className="flex items-center gap-4">
                Explore flavors
                <IconArrow className="h-5 w-5 accent-text transition-transform duration-500 group-hover:translate-x-1" />
              </span>
            </a>
          </div>
          {needsTilt && (
            <button ref={tiltBtn} onClick={requestTilt} className="mt-5 font-mono text-[11px] uppercase tracking-[0.2em] text-white/55 underline decoration-[rgb(var(--accent))] underline-offset-4">
              Tilt your phone to turn the can
            </button>
          )}
        </div>

        {/* ---------- social strip ---------- */}
        <div ref={socialRef} className="absolute inset-x-0 bottom-0 z-[4] flex items-center justify-center px-6 pb-6 md:justify-between md:px-[4vw] md:pb-8">
          <div className="hidden items-center gap-5 md:flex">
            <span className="eyebrow text-white/80">Monster Energy</span>
            <span className="h-px w-28 bg-white/40" />
          </div>
          <div className="flex items-center gap-3">
            {SOCIALS.map(({ name, Icon, href }) => (
              <a
                key={name}
                href={href}
                aria-label={name}
                className="cut-hex flex h-11 w-11 items-center justify-center bg-white/10 p-px transition-colors hover:bg-[rgb(var(--accent))]"
              >
                <span className="cut-hex flex h-full w-full items-center justify-center bg-black/80 text-white transition-colors hover:text-[rgb(var(--accent))]">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
              </a>
            ))}
          </div>
        </div>

        {/* ---------- liquid / fx ---------- */}
        <canvas ref={fxCanvas} className="pointer-events-none absolute inset-0 z-[5] h-full w-full" aria-hidden="true" />
      </div>

      {/* Curved Wipe Transition — the liquid leaves with an arched edge */}
      <div ref={arcRef} className="pointer-events-none absolute inset-x-0 top-full z-20 h-[26vh] opacity-0" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
          <path ref={arcFill} d="M0 0 H100 V4 Q50 96 0 4 Z" fill={LIQUID_BOTTOM} />
          <path
            ref={arcLine}
            d="M100 4 Q50 96 0 4"
            fill="none"
            stroke="rgb(var(--accent))"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            style={{ filter: 'drop-shadow(0 0 6px rgb(var(--accent)))' }}
          />
        </svg>
      </div>
    </section>
  )
}

/** Clip-path Text Reveal with a bristly brush edge at x (0..1). */
const BRISTLE = [0, 0.03, -0.015, 0.04, 0.005, 0.035, -0.01, 0.025, 0.045, 0.0, 0.03, -0.02, 0.02]
function brushClip(x: number) {
  const pts = BRISTLE.map((o, i) => `${((x + o) * 100).toFixed(2)}% ${((i / (BRISTLE.length - 1)) * 100).toFixed(1)}%`)
  return `polygon(0% 0%, ${pts.join(', ')}, 0% 100%)`
}

function burst(st: { bursts: Particle[] }, L: Layout) {
  const n = 140
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (Math.random() < 0.65 ? 0.55 + Math.random() * 0.5 : 0.05 + Math.random() * 0.5)
    const sp = (240 + Math.random() * 900) * (L.u / 560)
    st.bursts.push({
      x: L.baseX + (Math.random() - 0.5) * L.u * 0.3,
      y: L.baseY - L.u * 0.05,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0,
      max: 0.9 + Math.random() * 0.9,
      r: 1 + Math.random() * 3,
      a: 1,
    })
  }
}

function stepParticles(arr: Particle[], dt: number, gravity: number) {
  for (let i = arr.length - 1; i >= 0; i--) {
    const q = arr[i]
    q.life += dt
    if (q.life >= q.max) {
      arr.splice(i, 1)
      continue
    }
    q.vy += gravity * dt
    q.x += q.vx * dt
    q.y += q.vy * dt
  }
}

function drawDrop(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  drawSprite(g, getSprites().drop, x, y, r * 1.3, a)
}
