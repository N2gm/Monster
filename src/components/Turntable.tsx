import { useEffect, useLayoutEffect, useRef } from 'react'
import { store } from '../lib/assets'
import { ScrollTrigger, range, reducedMotion } from '../lib/motion'

const LABELS = [
  { at: 0.16, title: 'Ring-pull tab', note: 'Pops clean, every single time', ax: 52, ay: 6, lx: 92, ly: 10, side: 'right' as const },
  { at: 0.46, title: 'Full-wrap print', note: 'The claw runs edge to edge', ax: 30, ay: 46, lx: -34, ly: 42, side: 'left' as const },
  { at: 0.76, title: 'Domed base', note: 'Stands firm on any surface', ax: 58, ay: 93, lx: 100, ly: 86, side: 'right' as const },
]

/** Image Sequence on Scroll + Line Draw + Label Line Draw */
export function Turntable() {
  const secRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frontArc = useRef<SVGPathElement>(null)
  const backArc = useRef<SVGPathElement>(null)
  const lineRefs = useRef<(SVGPathElement | null)[]>([])
  const labelRefs = useRef<(HTMLDivElement | null)[]>([])
  const frameRef = useRef(-1)

  const draw = (p: number) => {
    const c = canvasRef.current
    const frames = store.sequence
    if (c && frames.length) {
      const i = Math.min(frames.length - 1, Math.floor(p * frames.length))
      if (i !== frameRef.current) {
        frameRef.current = i
        const g = c.getContext('2d')!
        g.clearRect(0, 0, c.width, c.height)
        g.drawImage(frames[i], 0, 0, c.width, c.height)
      }
    }
    const a1 = range(p, 0.02, 0.5)
    const a2 = range(p, 0.5, 0.98)
    if (frontArc.current) frontArc.current.style.strokeDashoffset = String(1 - a1)
    if (backArc.current) backArc.current.style.strokeDashoffset = String(1 - a2)
    LABELS.forEach((l, i) => {
      const k = range(p, l.at, l.at + 0.08)
      const line = lineRefs.current[i]
      if (line) line.style.strokeDashoffset = String(1 - k)
      const lab = labelRefs.current[i]
      if (lab) {
        const t = range(p, l.at + 0.05, l.at + 0.11)
        lab.style.opacity = String(t)
        lab.style.transform = `translateY(${(1 - t) * 14}px)`
      }
    })
  }

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    c.width = 520
    c.height = 780
    frameRef.current = -1
    draw(reducedMotion ? 0 : 0)
    if (reducedMotion) {
      frontArc.current && (frontArc.current.style.strokeDashoffset = '0')
      backArc.current && (backArc.current.style.strokeDashoffset = '0')
      lineRefs.current.forEach((l) => l && (l.style.strokeDashoffset = '0'))
      labelRefs.current.forEach((l) => l && ((l.style.opacity = '1'), (l.style.transform = 'none')))
    }
  }, [])

  useLayoutEffect(() => {
    if (reducedMotion) return
    const t = ScrollTrigger.create({
      trigger: secRef.current,
      start: 'top top',
      end: () => `+=${window.innerHeight * 2.6}`,
      pin: true,
      anticipatePin: 1,
      scrub: true,
      onUpdate: (s) => draw(s.progress),
    })
    return () => t.kill()
  }, [])

  return (
    <section ref={secRef} className="relative h-[100svh] overflow-hidden bg-void" aria-label="360 degree view">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_60%_55%,rgb(var(--accent)/0.12),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(closest-side,#000,transparent)]" />

      <div className="absolute left-6 top-[calc(var(--nav-h)+3vh)] z-10 max-w-[420px] md:left-[5vw] md:top-1/2 md:-translate-y-1/2">
        <p className="eyebrow accent-text">03 — 360°</p>
        <h2 className="mt-4 font-display text-[clamp(48px,6.4vw,110px)] uppercase leading-[0.86] text-ink">
          Turn it<span className="accent-text">.</span>
        </h2>
        <p className="mt-4 max-w-[30ch] text-lg leading-snug text-white/70 md:text-xl">It holds up from every angle.</p>
        <p className="mt-8 hidden font-mono text-[11px] uppercase tracking-[0.24em] text-white/35 md:block">Scroll to rotate · 72 frames</p>
      </div>

      <div className="absolute left-1/2 top-[58%] aspect-[2/3] h-[62svh] -translate-x-1/2 -translate-y-1/2 md:left-[58%] md:top-1/2 md:h-[74svh]">
        {/* back half of the orbit — behind the can */}
        <svg viewBox="0 0 100 150" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          <path
            ref={backArc}
            d="M -38 80 A 88 22 -8 0 1 138 62"
            fill="none"
            stroke="rgb(var(--accent))"
            strokeOpacity="0.45"
            strokeWidth="0.6"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset="1"
          />
        </svg>
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="Can rotating" role="img" />
        {store.fallback && <img src="/img/can-fallback.webp" alt="" className="absolute inset-0 h-full w-full object-contain" />}
        <svg viewBox="0 0 100 150" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          <path
            ref={frontArc}
            d="M 138 62 A 88 22 -8 0 1 -38 80"
            fill="none"
            stroke="rgb(var(--accent))"
            strokeWidth="0.9"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset="1"
            style={{ filter: 'drop-shadow(0 0 2px rgb(var(--accent)))' }}
          />
          {LABELS.map((l, i) => {
            const ex = l.side === 'right' ? l.lx - 4 : l.lx + 4
            const ax = l.ax
            const ay = l.ay * 1.5
            const ly = l.ly * 1.5
            return (
              <g key={l.title}>
                <circle cx={ax} cy={ay} r="1.1" fill="rgb(var(--accent))" />
                <path
                  ref={(el) => {
                    lineRefs.current[i] = el
                  }}
                  d={`M ${ax} ${ay} L ${(ax + ex) / 2} ${ly} L ${ex} ${ly}`}
                  fill="none"
                  stroke="rgb(var(--accent))"
                  strokeWidth="0.35"
                  pathLength={1}
                  strokeDasharray="1"
                  strokeDashoffset="1"
                />
              </g>
            )
          })}
        </svg>
        {LABELS.map((l, i) => (
          <div
            key={l.title}
            ref={(el) => {
              labelRefs.current[i] = el
            }}
            className={`absolute w-[150px] opacity-0 md:w-[200px] ${l.side === 'left' ? '-translate-x-full text-right' : ''}`}
            style={{ left: `${l.lx}%`, top: `calc(${l.ly}% - 22px)` }}
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] accent-text">0{i + 1}</p>
            <p className="mt-1 font-display text-lg uppercase leading-none text-ink md:text-2xl">{l.title}</p>
            <p className="mt-1 text-xs text-white/55">{l.note}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
