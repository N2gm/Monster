import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TextRoll } from './TextRoll'
import { FLAVORS } from '../data/flavors'
import { getActiveFlavor, subscribeActiveFlavor } from '../lib/theme'
import { navSync } from '../lib/navSync'

export const NAV = [
  { id: 'home', label: 'Home' },
  { id: 'flavors', label: 'Flavors' },
  { id: 'inside', label: 'Inside' },
  { id: 'find', label: 'Find It' },
]

// same tone as the submerged logo (black at 78%) so every word reads as one printed mark
const INK = 'rgba(0,0,0,0.78)'
const LOGO_HUE = 86 // hue of the lime claws in the logo artwork

/** Recolours only the claws/ENERGY of the logo: hue-rotate leaves the white wordmark untouched. */
function logoTint(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const d = mx - mn
  const s = mx === 0 ? 0 : d / mx
  if (s < 0.2) return 'saturate(0) brightness(1.45)'
  let h = 0
  if (mx === r) h = ((g - b) / d) % 6
  else if (mx === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  h *= 60
  return `hue-rotate(${Math.round(h - LOGO_HUE)}deg) saturate(${(0.9 + s * 0.5).toFixed(2)})`
}

/**
 * Fixed navbar that reacts to the first two sections:
 *  - Hero: the bar is submerged by the carbonated fill — an ink copy of the bar is clipped to
 *    the exact moving waterline published by the hero, with a meniscus glint on the surface.
 *  - Flavors: the logo claws take the active flavor's colour and the CTA becomes "Find <flavor>".
 */
export function Navbar({ active, onNav, visible }: { active: string; onNav: (id: string) => void; visible: boolean }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({})
  const listRef = useRef<HTMLDivElement>(null)
  const inkRef = useRef<HTMLDivElement>(null)
  const surfRef = useRef<SVGPathElement>(null)
  const rimRef = useRef<SVGPathElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const [pill, setPill] = useState({ x: 0, w: 0 })
  const [flavorIdx, setFlavorIdx] = useState(() => Math.max(0, FLAVORS.findIndex((f) => f.id === getActiveFlavor())))

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(
    () => subscribeActiveFlavor(() => setFlavorIdx(Math.max(0, FLAVORS.findIndex((f) => f.id === getActiveFlavor())))),
    [],
  )

  useLayoutEffect(() => {
    const measure = () => {
      const el = linkRefs.current[active]
      const list = listRef.current
      if (!el || !list) return
      const a = el.getBoundingClientRect()
      const b = list.getBoundingClientRect()
      setPill({ x: a.left - b.left, w: a.width })
    }
    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [active])

  // waterline: clip the ink copy of the bar to the liquid band every frame
  useEffect(() => {
    const N = 28
    let raf = 0
    let vw = window.innerWidth
    let H = inkRef.current?.offsetHeight || 72
    let shown = false
    const onResize = () => {
      vw = window.innerWidth
      H = inkRef.current?.offsetHeight || 72
      svgRef.current?.setAttribute('viewBox', `0 0 ${vw} ${H}`)
    }
    onResize()
    window.addEventListener('resize', onResize)
    const hide = () => {
      if (!shown) return
      shown = false
      if (inkRef.current) inkRef.current.style.visibility = 'hidden'
      surfRef.current?.setAttribute('d', '')
      rimRef.current?.setAttribute('d', '')
    }
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const water = navSync.water
      const ink = inkRef.current
      if (!water || !ink) return hide()
      const top: number[] = []
      const bot: number[] = []
      let any = false
      let surfIn = false
      let rimIn = false
      for (let i = 0; i <= N; i++) {
        const [t, b] = water((i / N) * vw)
        top.push(t)
        bot.push(b)
        if (Math.min(b, H) > Math.max(t, 0)) any = true
        if (t > 0 && t < H) surfIn = true
        if (b > 0 && b < H) rimIn = true
      }
      if (!any) return hide()
      const pts: string[] = []
      for (let i = 0; i <= N; i++) pts.push(`${((i / N) * vw).toFixed(1)}px ${Math.min(H, Math.max(0, top[i])).toFixed(1)}px`)
      for (let i = N; i >= 0; i--) pts.push(`${((i / N) * vw).toFixed(1)}px ${Math.min(H, Math.max(0, bot[i])).toFixed(1)}px`)
      ink.style.clipPath = `polygon(${pts.join(',')})`
      if (!shown) {
        shown = true
        ink.style.visibility = 'visible'
      }
      const line = (ys: number[]) => ys.map((y, i) => `${i ? 'L' : 'M'}${((i / N) * vw).toFixed(1)} ${y.toFixed(1)}`).join('')
      surfRef.current?.setAttribute('d', surfIn ? line(top) : '')
      rimRef.current?.setAttribute('d', rimIn ? line(bot) : '')
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    setOpen(false)
    onNav(id)
  }

  const inFlavors = active === 'flavors'
  const flavor = FLAVORS[flavorIdx] ?? FLAVORS[0]
  const cta = inFlavors ? `Find ${flavor.name}` : 'Find a store'

  const bar = (ink: boolean) => (
    <nav className="relative mx-auto flex h-[var(--nav-h)] max-w-[1600px] items-center justify-between px-5 md:px-10">
      <a href="#home" onClick={ink ? undefined : go('home')} tabIndex={ink ? -1 : undefined} className="group flex items-center" aria-label={ink ? undefined : 'Monster Energy home'}>
        <img
          src="/img/logo.webp"
          alt={ink ? '' : 'Monster Energy'}
          width={788}
          height={347}
          draggable={false}
          className={`h-9 w-auto select-none transition-[transform,filter] duration-[900ms] group-hover:scale-[1.04] md:h-10 ${ink ? '' : 'drop-shadow-[0_0_10px_rgb(var(--accent)/0.35)]'}`}
          style={{ filter: ink ? 'brightness(0) opacity(0.78)' : inFlavors ? logoTint(flavor.color) : undefined }}
        />
      </a>

      <div ref={ink ? undefined : listRef} className="relative hidden items-center gap-2 md:flex">
        <span
          className="cut-hex absolute top-1/2 h-10 -translate-y-1/2 transition-all duration-500 ease-[cubic-bezier(.7,0,.2,1)]"
          style={{ left: pill.x, width: pill.w, background: ink ? INK : 'rgb(var(--accent))', padding: ink ? 1.5 : 1 }}
          aria-hidden="true"
        >
          <span className="cut-hex block h-full w-full" style={{ background: ink ? 'rgba(0,0,0,0.08)' : '#071004' }} />
        </span>
        {NAV.map((n) => (
          <a
            key={n.id}
            ref={
              ink
                ? undefined
                : (el) => {
                    linkRefs.current[n.id] = el
                  }
            }
            href={`#${n.id}`}
            onClick={ink ? undefined : go(n.id)}
            tabIndex={ink ? -1 : undefined}
            aria-current={!ink && active === n.id ? 'page' : undefined}
            className={`roll-host relative z-10 flex h-10 items-center gap-2 px-5 text-[14px] font-medium tracking-wide transition-colors ${
              ink ? 'font-semibold' : active === n.id || active === 'home' ? 'accent-text' : 'text-white/75 hover:text-white'
            }`}
            style={ink ? { color: INK } : undefined}
          >
            <TextRoll text={n.label} />
          </a>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <a
          href="#find"
          onClick={ink ? undefined : go('find')}
          tabIndex={ink ? -1 : undefined}
          className="btn-chip roll-host"
          style={ink ? { background: INK, color: '#c4fc4e' } : undefined}
        >
          {inFlavors && <span className="hidden h-2 w-2 rotate-45 md:block" style={{ background: ink ? '#c6ff52' : flavor.onColor }} aria-hidden="true" />}
          <span key={cta} className="nav-swap hidden md:inline-flex">
            <TextRoll text={cta} />
          </span>
          <span className="md:hidden">
            <TextRoll text="Find a store" />
          </span>
        </a>
        {ink ? (
          <span className="relative flex h-10 w-10 items-center justify-center md:hidden">
            <span className={`absolute h-[1.5px] w-6 ${open ? 'rotate-[38deg]' : '-translate-y-[5px] -skew-x-12'}`} style={{ background: INK }} />
            <span className={`absolute h-[1.5px] w-6 ${open ? '-rotate-[38deg]' : 'translate-y-[5px] -skew-x-12'}`} style={{ background: INK }} />
          </span>
        ) : (
          <button
            className="relative flex h-10 w-10 items-center justify-center md:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            <span className={`absolute h-[1.5px] w-6 bg-ink transition-transform duration-500 ${open ? 'rotate-[38deg]' : '-translate-y-[5px] -skew-x-12'}`} />
            <span className={`absolute h-[1.5px] w-6 bg-ink transition-transform duration-500 ${open ? '-rotate-[38deg]' : 'translate-y-[5px] -skew-x-12'}`} />
          </button>
        )}
      </div>
    </nav>
  )

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[opacity,transform] duration-700 ${
        visible ? 'translate-y-0 opacity-100' : '-translate-y-4 opacity-0'
      }`}
    >
      <div
        className={`absolute inset-0 border-b transition-all duration-500 ${
          scrolled || open ? 'border-white/10 bg-black/55 backdrop-blur-xl' : 'border-transparent bg-transparent'
        }`}
      />
      {bar(false)}

      {/* submerged copy of the bar, clipped to the hero's live waterline */}
      <div
        ref={inkRef}
        aria-hidden="true"
        inert
        className="pointer-events-none absolute inset-x-0 top-0 h-[var(--nav-h)] overflow-hidden"
        style={{ visibility: 'hidden', background: 'linear-gradient(to bottom, #c4fc4e, #a6ef2c)' }}
      >
        {bar(true)}
      </div>
      <svg ref={svgRef} className="pointer-events-none absolute inset-x-0 top-0 h-[var(--nav-h)] w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
        <path ref={surfRef} fill="none" stroke="rgba(250,255,235,0.95)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        <path ref={rimRef} fill="none" stroke="rgb(var(--accent))" strokeWidth="2" vectorEffect="non-scaling-stroke" style={{ filter: 'drop-shadow(0 0 6px rgb(var(--accent)))' }} />
      </svg>

      <div
        className={`relative overflow-hidden border-b border-white/10 bg-black/80 backdrop-blur-xl transition-[max-height] duration-500 md:hidden ${
          open ? 'max-h-80' : 'max-h-0 border-transparent'
        }`}
      >
        <ul className="flex flex-col px-5 py-4">
          {NAV.map((n, i) => (
            <li
              key={n.id}
              className="transition-all duration-500"
              style={{ transitionDelay: open ? `${80 + i * 60}ms` : '0ms', opacity: open ? 1 : 0, transform: open ? 'none' : 'translateY(-8px)' }}
            >
              <a
                href={`#${n.id}`}
                onClick={go(n.id)}
                className={`flex items-center justify-between border-b border-white/5 py-3.5 font-display text-2xl uppercase tracking-wide ${
                  active === n.id ? 'accent-text' : 'text-ink'
                }`}
              >
                {n.label}
                <span className="font-mono text-xs text-white/40">0{i + 1}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </header>
  )
}
