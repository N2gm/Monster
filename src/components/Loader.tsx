import { useEffect, useRef, useState } from 'react'
import { loadAll, type Progress } from '../lib/assets'
import { gsap, reducedMotion } from '../lib/motion'

let loadPromise: Promise<void> | null = null
let lastProgress: Progress = { value: 0, label: 'Streaming can model' }
const subs = new Set<(p: Progress) => void>()
// Downloads start immediately; the heavy GPU/CPU work (model decode + baking) waits for the
// counter to appear, so the film plays smoothly and every percent shown tracks real work.
let releaseBake: () => void = () => {}
const bakeGate = new Promise<void>((r) => (releaseBake = r))
function startLoad() {
  if (!loadPromise)
    loadPromise = loadAll((p) => {
      lastProgress = p
      subs.forEach((s) => s(p))
    }, bakeGate)
  return loadPromise
}

const VIDEO_SRC = '/video/loader.webm'
/** the claws stand complete, a beat before the green energy hits them — the counter runs here */
const HOLD_AT = 4.85
/** puddle centre inside the video frame (fraction of its height) */
const PUDDLE_Y = 0.88
/** viewport height fraction where the puddle sits */
const STAGE_Y = 0.64

type Phase = 'intro' | 'hold' | 'finale' | 'exit'

/**
 * Liquid claw film → real asset counter → energy surge → the settled puddle is pressed into a
 * green flash line that splits the screen open onto the hero. The counter only moves with the
 * real pipeline.
 */
export function Loader({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const [label, setLabel] = useState(lastProgress.label)
  const target = useRef(0)
  const shown = useRef(0)
  const loaded = useRef(false)
  const phase = useRef<Phase>('intro')
  const videoOk = useRef(true)
  const rootRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const botRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<HTMLDivElement>(null)
  const flashRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const filmRef = useRef<HTMLDivElement>(null)
  const counterRef = useRef<HTMLSpanElement>(null)
  const uiRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const sub = (p: Progress) => {
      target.current = p.value
      setLabel(p.label)
    }
    subs.add(sub)
    sub(lastProgress)
    startLoad().then(() => {
      loaded.current = true
      target.current = 1
    })
    return () => {
      subs.delete(sub)
    }
  }, [])

  useEffect(() => {
    const video = videoRef.current!
    let raf = 0
    let exitTl: gsap.core.Timeline | null = null

    const toHold = () => {
      if (phase.current !== 'intro') return
      phase.current = 'hold'
      releaseBake()
      video.pause()
      if (videoOk.current && Math.abs(video.currentTime - HOLD_AT) > 0.08) video.currentTime = HOLD_AT
      // the claws breathe while the real pipeline works
      gsap.to(glowRef.current, { opacity: 1, duration: 0.8, ease: 'power2.out' })
    }

    const toFinale = () => {
      phase.current = 'finale'
      if (!videoOk.current || reducedMotion) return runExit()
      gsap.to(glowRef.current, { opacity: 0, duration: 0.6 })
      // continue from the exact held frame — no seek, no jump
      video.play().catch(() => runExit())
    }

    const runExit = () => {
      if (phase.current === 'exit') return
      phase.current = 'exit'
      video.pause()
      if (reducedMotion) {
        onReveal()
        gsap.to(rootRef.current, { opacity: 0, duration: 0.5, onComplete: onDone })
        return
      }
      const vw = window.innerWidth
      const vh = window.innerHeight
      const film = filmRef.current!
      const filmW = film.getBoundingClientRect().width
      const lift = vh * (0.5 - STAGE_Y)
      // grey puddle → green energy: tint driven through a proxy so every filter step interpolates
      const tint = { k: 0 }
      const paint = () => {
        const k = tint.k
        film.style.filter = `sepia(${k}) hue-rotate(${48 * k}deg) saturate(${1 + 5 * k}) brightness(${1 + 1.1 * k})`
      }
      exitTl = gsap.timeline({ onComplete: onDone })
      exitTl
        .to(uiRef.current, { opacity: 0, y: 12, duration: 0.5, ease: 'power2.in' }, 0)
        // 1 — the still puddle charges green and is pressed flat into a blade of light
        .to(tint, { k: 1, duration: 0.8, ease: 'power2.inOut', onUpdate: paint }, 0)
        .to(film, { scaleY: 0.025, scaleX: 1.02, duration: 0.95, ease: 'expo.inOut' }, 0.1)
        .fromTo(lineRef.current, { opacity: 0, scaleX: (filmW * 0.86) / vw }, { opacity: 1, duration: 0.3, ease: 'power1.out' }, 0.62)
        .to(film, { opacity: 0, duration: 0.25 }, 0.85)
        // 2 — the blade snaps edge to edge and rises to the horizon line
        .to(lineRef.current, { scaleX: 1, duration: 0.7, ease: 'expo.inOut' }, 0.95)
        .to([lineRef.current, flashRef.current], { y: lift, duration: 0.7, ease: 'power3.inOut' }, 0.95)
        .fromTo(flashRef.current, { opacity: 0, scaleX: 0.3 }, { opacity: 1, scaleX: 1, duration: 0.5, ease: 'power2.out' }, 1.2)
        .to(flashRef.current, { opacity: 0, scaleY: 0.4, duration: 0.6, ease: 'power2.in' }, 1.7)
        // 3 — the flash splits the screen: top half lifts, bottom half drops, the hero is behind
        .add(() => onReveal(), 1.62)
        // one line becomes two edges — the green split itself opens the screen
        .set([topRef.current!.firstElementChild, botRef.current!.firstElementChild], { opacity: 1 }, 1.65)
        .set(lineRef.current, { opacity: 0 }, 1.65)
        .to([topRef.current!.firstElementChild, botRef.current!.firstElementChild], { opacity: 0, duration: 0.55, ease: 'power1.in' }, 2.2)
        .to(topRef.current, { yPercent: -100, duration: 1.15, ease: 'power4.inOut' }, 1.65)
        .to(botRef.current, { yPercent: 100, duration: 1.15, ease: 'power4.inOut' }, 1.65)
    }

    const tick = () => {
      raf = requestAnimationFrame(tick)
      const ph = phase.current
      if (ph === 'intro' && videoOk.current && video.currentTime >= HOLD_AT) toHold()
      if (ph === 'hold') {
        // counter eases toward real progress but never runs ahead of it
        const gap = target.current - shown.current
        shown.current += gap > 0 ? Math.max(gap * 0.09, Math.min(gap, 0.0025)) : 0
        if (target.current >= 1 && shown.current > 0.995) shown.current = 1
        if (loaded.current && shown.current === 1) toFinale()
      }
      if (ph === 'finale' && (video.ended || video.currentTime >= video.duration - 0.05)) runExit()
      if (counterRef.current) counterRef.current.textContent = String(Math.round(shown.current * 100))
    }
    raf = requestAnimationFrame(tick)

    // if the film cannot play (codec / autoplay policy), go straight to the counter
    const fail = () => {
      videoOk.current = false
      if (filmRef.current) filmRef.current.style.opacity = '0'
      if (phase.current === 'intro') toHold()
      if (phase.current === 'finale') runExit()
    }
    video.addEventListener('error', fail)
    if (reducedMotion) {
      video.addEventListener('loadeddata', () => (video.currentTime = HOLD_AT), { once: true })
      toHold()
    } else {
      video.play().catch(fail)
    }
    const guard = setTimeout(() => {
      if (phase.current === 'intro' && video.currentTime < 0.05) fail()
    }, 3000)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(guard)
      exitTl?.kill()
      video.removeEventListener('error', fail)
    }
  }, [onDone, onReveal])

  // film width; the puddle is pinned to STAGE_Y and the counter sits right beneath it
  const W = 'min(94vw, 980px, 150svh)'
  const H = `(${W} * 0.5637)`

  return (
    <div ref={rootRef} className="fixed inset-0 z-[100]" aria-live="polite" aria-label="Loading">
      {/* two black halves that part along the flash line */}
      {/* the flash line splits into these two glowing edges as the halves part */}
      <div ref={topRef} className="absolute inset-x-0 top-0 h-1/2 bg-black will-change-transform">
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-lime opacity-0 shadow-[0_0_24px_4px_rgba(157,255,30,0.8)]" />
      </div>
      <div ref={botRef} className="absolute inset-x-0 bottom-0 h-1/2 bg-black will-change-transform">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-lime opacity-0 shadow-[0_0_24px_4px_rgba(157,255,30,0.8)]" />
      </div>

      <div
        ref={filmRef}
        className="absolute left-1/2 -translate-x-1/2"
        style={{ width: W, top: `calc(${STAGE_Y * 100}% - ${H} * ${PUDDLE_Y})`, transformOrigin: `50% ${PUDDLE_Y * 100}%` }}
      >
        <div
          ref={glowRef}
          className="pointer-events-none absolute left-1/2 top-[8%] h-[80%] w-[48%] -translate-x-1/2 rounded-full opacity-0 blur-3xl"
          style={{ background: 'radial-gradient(closest-side, rgba(157,255,30,0.16), transparent)', animation: 'loader-breathe 2.4s ease-in-out infinite' }}
        />
        <video
          ref={videoRef}
          src={VIDEO_SRC}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          className="relative block h-auto w-full select-none"
          style={{
            // feather every edge so the frame never reads as a rectangle on black
            maskImage: 'linear-gradient(to right, transparent, #000 7%, #000 93%, transparent), linear-gradient(to bottom, transparent, #000 12%, #000 90%, transparent)',
            maskComposite: 'intersect',
            WebkitMaskImage: 'linear-gradient(to right, transparent, #000 7%, #000 93%, transparent), linear-gradient(to bottom, transparent, #000 12%, #000 90%, transparent)',
            WebkitMaskComposite: 'source-in',
          }}
          aria-hidden="true"
        />
      </div>

      <div ref={flashRef} className="pointer-events-none absolute inset-x-0 opacity-0" style={{ top: `${STAGE_Y * 100}%` }}>
        <div className="absolute left-1/2 top-0 h-28 w-[90vw] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(190,255,110,0.55),rgba(157,255,30,0.18)_55%,transparent)] blur-xl" />
      </div>
      <div
        ref={lineRef}
        className="pointer-events-none absolute inset-x-0 h-[2px] -translate-y-1/2 bg-lime opacity-0 shadow-[0_0_24px_4px_rgba(157,255,30,0.8)]"
        style={{ top: `${STAGE_Y * 100}%` }}
      />
      <div
        ref={uiRef}
        className="absolute inset-x-0 flex flex-col items-center gap-3"
        style={{ top: `calc(${STAGE_Y * 100}% + ${H} * 0.09 + 10px)` }}
      >
        <div className="flex items-start font-mono font-bold leading-none text-ink">
          <span ref={counterRef} className="text-5xl tabular-nums md:text-7xl">
            0
          </span>
          <span className="ml-1 mt-1 text-lg text-lime md:text-2xl">%</span>
        </div>
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-white/40 md:text-[11px]">{label}</p>
      </div>
    </div>
  )
}
