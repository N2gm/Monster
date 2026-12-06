import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { store } from '../lib/assets'
import { ScrollTrigger, range, reducedMotion } from '../lib/motion'
import { currentTheme, onTheme } from '../lib/theme'
import { ExplodedCan } from '../three/ExplodedCan'

const R = 0.386
const CHIPS = [
  { name: 'Caffeine', note: 'The kick', at: 0.48, pos: [22, 20], mpos: [5, 15] },
  { name: 'Taurine', note: 'Amino acid', at: 0.56, pos: [12, 47], mpos: [58, 24] },
  { name: 'Vitamins', note: 'B-group blend', at: 0.64, pos: [19, 76], mpos: [5, 58] },
  { name: 'Carbonated water', note: 'The fizz', at: 0.72, pos: [70, 84], mpos: [56, 66] },
]

/** Exploded View */
export function Exploded() {
  const secRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const chipRefs = useRef<(HTMLDivElement | null)[]>([])
  const lineRefs = useRef<(SVGPathElement | null)[]>([])
  const dotRefs = useRef<(SVGCircleElement | null)[]>([])
  const pRef = useRef(reducedMotion ? 0.7 : 0)
  const [mobile, setMobile] = useState(() => window.innerWidth < 768)

  useEffect(() => {
    const on = () => setMobile(window.innerWidth < 768)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  useLayoutEffect(() => {
    if (reducedMotion) return
    const t = ScrollTrigger.create({
      trigger: secRef.current,
      start: 'top top',
      end: () => `+=${window.innerHeight * 3}`,
      pin: true,
      anticipatePin: 1,
      onUpdate: (s) => {
        pRef.current = s.progress
      },
    })
    return () => t.kill()
  }, [])

  useEffect(() => {
    if (store.fallback || !store.can) return
    const sec = secRef.current!
    let can: ExplodedCan | null = null
    let visible = false
    let raf = 0
    let ps = pRef.current
    let offTheme: (() => void) | null = null
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting
        if (visible && !can) {
          can = new ExplodedCan(canvasRef.current!)
          can.setAccent(currentTheme())
          offTheme = onTheme((hex) => can?.setAccent(hex))
          resize()
        }
      },
      { rootMargin: '100% 0px' },
    )
    io.observe(sec)
    const resize = () => {
      if (!can) return
      const r = sec.getBoundingClientRect()
      can.resize(r.width, r.height)
    }
    window.addEventListener('resize', resize)
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (!visible || !can) return
      ps += (pRef.current - ps) * 0.14
      const w = sec.clientWidth
      const h = sec.clientHeight
      const isMobile = w < 768
      can.update(ps, now / 1000, isMobile)
      can.render()
      const o = can.offsets
      const anchors = [
        new THREE.Vector3(0, 0.95 + o.lid, 0),
        new THREE.Vector3(-R, 0.35 + o.up, 0),
        new THREE.Vector3(-R, -0.5 + o.low, 0),
        new THREE.Vector3(R, -0.05 + (o.up + o.low) / 2, 0),
      ]
      CHIPS.forEach((c, i) => {
        const a = anchors[i].clone().project(can!.camera)
        const ax = (a.x * 0.5 + 0.5) * w
        const ay = (-a.y * 0.5 + 0.5) * h
        const chip = chipRefs.current[i]
        const line = lineRefs.current[i]
        const dot = dotRefs.current[i]
        const k = range(ps, c.at, c.at + 0.06)
        if (chip) {
          const t = range(ps, c.at + 0.04, c.at + 0.09)
          chip.style.opacity = String(t)
          chip.style.translate = `0 ${(1 - t) * 12 + Math.sin(now / 900 + i) * 4}px`
          const cr = chip.getBoundingClientRect()
          const sr = sec.getBoundingClientRect()
          const cx = cr.left - sr.left
          const cy = cr.top - sr.top + cr.height / 2
          const ex = ax < cx ? cx : cx + cr.width
          if (line) {
            line.setAttribute('d', `M ${ax} ${ay} L ${(ax + ex) / 2} ${cy} L ${ex} ${cy}`)
            line.style.strokeDashoffset = String(1 - k)
          }
          if (dot) {
            dot.setAttribute('cx', String(ax))
            dot.setAttribute('cy', String(ay))
            dot.style.opacity = String(k)
          }
        }
      })
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('resize', resize)
      offTheme?.()
      can?.dispose()
    }
  }, [])

  return (
    <section ref={secRef} className="relative h-[100svh] overflow-hidden bg-[#070807]" aria-label="Exploded view of the can">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_55%_at_50%_50%,rgb(var(--accent)/0.1),transparent_70%)]" />
      <div className="absolute left-6 top-[calc(var(--nav-h)+3vh)] z-10 md:left-[5vw]">
        <p className="eyebrow accent-text">04 — Exploded view</p>
        <h2 className="mt-3 font-display text-[clamp(40px,5vw,84px)] uppercase leading-[0.88] text-ink">
          Inside
          <br />
          the can
        </h2>
      </div>
      <p className="absolute bottom-8 right-6 z-10 max-w-[24ch] text-right font-mono text-[11px] uppercase tracking-[0.2em] text-white/35 md:right-[5vw]">
        Scroll back up to put it back together
      </p>

      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {store.fallback && (
        <img src="/img/can-fallback.webp" alt="" className="absolute left-1/2 top-1/2 h-[60svh] -translate-x-1/2 -translate-y-1/2 object-contain" />
      )}

      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        {CHIPS.map((c, i) => (
          <g key={c.name}>
            <path
              ref={(el) => {
                lineRefs.current[i] = el
              }}
              fill="none"
              stroke="rgb(var(--accent))"
              strokeWidth="1"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={reducedMotion ? 0 : 1}
            />
            <circle
              ref={(el) => {
                dotRefs.current[i] = el
              }}
              r="3.5"
              fill="rgb(var(--accent))"
              style={{ opacity: 0 }}
            />
          </g>
        ))}
      </svg>

      {CHIPS.map((c, i) => {
        const [x, y] = mobile ? c.mpos : c.pos
        return (
          <div
            key={c.name}
            ref={(el) => {
              chipRefs.current[i] = el
            }}
            className="cut-sm absolute z-10 w-[150px] border border-white/10 bg-black/60 p-3 backdrop-blur-md md:w-[200px] md:p-4"
            style={{ left: `${x}%`, top: `${y}%`, opacity: reducedMotion ? 1 : 0 }}
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] accent-text">0{i + 1} · Ingredient</p>
            <p className="mt-1.5 font-display text-lg uppercase leading-none text-ink md:text-2xl">{c.name}</p>
            <p className="mt-1 text-xs text-white/50">{c.note}</p>
          </div>
        )
      })}
    </section>
  )
}
