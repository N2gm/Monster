import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FLAVORS, STAT_ROWS, type Flavor } from '../data/flavors'
import { store } from '../lib/assets'
import { gsap, ScrollTrigger, clamp, getLenis, reducedMotion, scrollToEl, scrollToY } from '../lib/motion'
import { setActiveFlavor, setTheme } from '../lib/theme'
import { TextRoll } from './TextRoll'
import { IconArrow, IconClose } from './icons'

const N = FLAVORS.length
const canSrc = (f: Flavor) => store.flavorCans[f.id] || '/img/can-fallback.webp'

function useIsMobile() {
  const [m, setM] = useState(() => window.innerWidth < 768)
  useEffect(() => {
    const on = () => setM(window.innerWidth < 768)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return m
}

function cardSize() {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const w = Math.round(Math.min(380, Math.max(280, vw * 0.24), (vh * 0.58) / 1.42))
  return { w, h: Math.round(w * 1.42), gap: Math.round(w * 0.16) }
}

export function Flavors({ ready }: { ready: boolean }) {
  const mobile = useIsMobile()
  const [active, setActive] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  const imgRefs = useRef<Record<string, HTMLImageElement | null>>({})
  const trigRef = useRef<ScrollTrigger | null>(null)
  const coverRef = useRef<HTMLDivElement>(null)

  const activate = useCallback((i: number) => {
    setActive((prev) => (prev === i ? prev : i))
    const f = FLAVORS[i]
    setTheme(f.color, f.onColor)
    setActiveFlavor(f.id)
  }, [])

  const goTo = useCallback(
    (i: number, immediate = false) => {
      if (mobile) {
        const el = coverRef.current
        const card = el?.children[i] as HTMLElement | undefined
        if (el && card) el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.clientWidth) / 2, behavior: immediate ? 'auto' : 'smooth' })
        if (!immediate) scrollToEl(document.getElementById('flavors'))
        return
      }
      const t = trigRef.current
      if (!t) return
      const y = t.start + (i / (N - 1)) * (t.end - t.start)
      if (immediate) getLenis()?.scrollTo(y, { immediate: true, force: true })
      else scrollToY(y, 1.2)
    },
    [mobile],
  )

  // Deep links like #ultra-rosa
  useEffect(() => {
    if (!ready) return
    const fromHash = () => {
      const id = decodeURIComponent(location.hash.slice(1))
      const i = FLAVORS.findIndex((f) => f.id === id)
      if (i < 0) return
      ScrollTrigger.refresh()
      goTo(i, true)
      activate(i)
      setTimeout(() => setOpenId(id), 450)
    }
    const t = setTimeout(fromHash, 60)
    window.addEventListener('hashchange', fromHash)
    return () => {
      clearTimeout(t)
      window.removeEventListener('hashchange', fromHash)
    }
  }, [ready, goTo, activate])

  return (
    <>
      {mobile ? (
        <MobileCoverFlow coverRef={coverRef} active={active} onActive={activate} onOpen={setOpenId} imgRefs={imgRefs} hidden={openId} />
      ) : (
        <DesktopTrack trigRef={trigRef} active={active} onActive={activate} onOpen={setOpenId} imgRefs={imgRefs} goTo={goTo} hidden={openId} />
      )}
      {openId && <FlavorOverlay id={openId} imgRefs={imgRefs} onClose={() => setOpenId(null)} />}
    </>
  )
}

type TrackProps = {
  active: number
  onActive: (i: number) => void
  onOpen: (id: string) => void
  imgRefs: React.MutableRefObject<Record<string, HTMLImageElement | null>>
  hidden: string | null
}

function SectionHeader({ active }: { active: number }) {
  const f = FLAVORS[active]
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--nav-h)+3vh)] z-10 flex items-end justify-between px-6 md:px-[4vw]">
      <div>
        <p className="eyebrow accent-text">02 — Flavors</p>
        <h2 className="mt-3 font-display text-[clamp(44px,6.4vw,104px)] uppercase leading-[0.86] tracking-tight text-ink">
          Choose your
          <br />
          <span className="italic accent-text">beast</span>
        </h2>
      </div>
      <div className="hidden text-right md:block">
        <p className="font-mono text-sm text-white/45">
          <span className="text-ink">{String(active + 1).padStart(2, '0')}</span> / {String(N).padStart(2, '0')}
        </p>
        <p className="mt-1 font-display text-2xl uppercase tracking-wide text-ink">{f.name}</p>
      </div>
    </div>
  )
}

/** Pinned Horizontal Scroll */
function DesktopTrack({ trigRef, active, onActive, onOpen, imgRefs, goTo, hidden }: TrackProps & { trigRef: React.MutableRefObject<ScrollTrigger | null>; goTo: (i: number) => void }) {
  const secRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(cardSize)
  const activeRef = useRef(active)
  activeRef.current = active

  useEffect(() => {
    const on = () => setSize(cardSize())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  useLayoutEffect(() => {
    const sec = secRef.current!
    const track = trackRef.current!
    const cards = Array.from(track.children) as HTMLElement[]
    const step = size.w + size.gap
    const apply = (prog: number) => {
      const pos = prog * (N - 1)
      track.style.transform = `translate3d(${window.innerWidth / 2 - size.w / 2 - pos * step}px,0,0)`
      cards.forEach((c, i) => {
        const d = Math.abs(i - pos)
        c.style.setProperty('--s', String(1 - Math.min(d, 2) * 0.14))
        c.style.opacity = String(1 - Math.min(d, 2.4) * 0.3)
        c.style.filter = `saturate(${1 - Math.min(d, 1) * 0.6}) brightness(${1 - Math.min(d, 1.5) * 0.25})`
        c.style.zIndex = String(10 - Math.round(d))
      })
      if (barRef.current) barRef.current.style.transform = `scaleX(${prog})`
      const a = Math.round(pos)
      if (a !== activeRef.current) onActive(a)
    }
    const t = ScrollTrigger.create({
      trigger: sec,
      start: 'top top',
      end: () => `+=${(N - 1) * step * 1.25}`,
      pin: true,
      anticipatePin: 1,
      onUpdate: (self) => apply(self.progress),
      onRefresh: (self) => apply(self.progress),
    })
    trigRef.current = t
    apply(0)
    return () => {
      t.kill()
      trigRef.current = null
    }
  }, [size, onActive, trigRef])

  return (
    <section ref={secRef} id="flavors" className="relative z-10 h-[100svh] overflow-hidden bg-void" aria-label="Flavors">
      <div className="absolute inset-x-0 top-0 h-px accent-bg shadow-[0_0_14px_rgb(var(--accent))]" />
      <div
        className="pointer-events-none absolute left-1/2 top-[52%] h-[80vh] w-[80vh] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50 blur-3xl transition-colors"
        style={{ background: 'radial-gradient(closest-side, rgb(var(--accent) / 0.45), transparent)' }}
      />
      <SectionHeader active={active} />
      <div className="absolute inset-x-0 top-[54%] -translate-y-1/2">
        <div ref={trackRef} className="flex will-change-transform" style={{ gap: size.gap }}>
          {FLAVORS.map((f, i) => (
            <FlavorCard key={f.id} f={f} i={i} w={size.w} h={size.h} active={i === active} onOpen={onOpen} imgRefs={imgRefs} hidden={hidden === f.id} />
          ))}
        </div>
      </div>
      <Dock active={active} onPick={goTo} />
      <div className="absolute inset-x-[4vw] bottom-[3.2vh] h-px bg-white/10">
        <div ref={barRef} className="h-full origin-left accent-bg shadow-[0_0_10px_rgb(var(--accent))]" />
      </div>
    </section>
  )
}

/** Cover Flow Carousel (mobile) */
function MobileCoverFlow({ coverRef, active, onActive, onOpen, imgRefs, hidden }: TrackProps & { coverRef: React.RefObject<HTMLDivElement | null> }) {
  const activeRef = useRef(active)
  activeRef.current = active
  useEffect(() => {
    const el = coverRef.current!
    const cards = Array.from(el.children) as HTMLElement[]
    const on = () => {
      const mid = el.scrollLeft + el.clientWidth / 2
      let best = 0
      let bestD = Infinity
      cards.forEach((c, i) => {
        const cc = c.offsetLeft + c.clientWidth / 2
        const d = (cc - mid) / c.clientWidth
        const ad = Math.abs(d)
        if (ad < bestD) {
          bestD = ad
          best = i
        }
        c.style.transform = `perspective(900px) translateZ(${-Math.min(ad, 2) * 110}px) rotateY(${clamp(-d * 42, -60, 60)}deg)`
        c.style.opacity = String(1 - Math.min(ad, 2) * 0.32)
        c.style.zIndex = String(10 - Math.round(ad))
      })
      if (best !== activeRef.current) onActive(best)
    }
    on()
    el.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      el.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [coverRef, onActive])
  const w = Math.min(300, window.innerWidth * 0.7)
  return (
    <section id="flavors" className="relative z-10 overflow-hidden bg-void pb-14 pt-[calc(var(--nav-h)+2vh)]" aria-label="Flavors">
      <div className="absolute inset-x-0 top-0 h-px accent-bg shadow-[0_0_14px_rgb(var(--accent))]" />
      <div
        className="pointer-events-none absolute left-1/2 top-[60%] h-[70vh] w-[70vh] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50 blur-3xl"
        style={{ background: 'radial-gradient(closest-side, rgb(var(--accent) / 0.45), transparent)' }}
      />
      <div className="relative px-6">
        <p className="eyebrow accent-text">02 — Flavors</p>
        <h2 className="mt-3 font-display text-[52px] uppercase leading-[0.86] text-ink">
          Choose your <span className="italic accent-text">beast</span>
        </h2>
        <p className="mt-3 font-mono text-xs text-white/45">
          Swipe · <span className="text-ink">{String(active + 1).padStart(2, '0')}</span> / {String(N).padStart(2, '0')}
        </p>
      </div>
      <div
        ref={coverRef}
        className="relative mt-8 flex snap-x snap-mandatory overflow-x-auto py-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ paddingInline: `calc(50vw - ${w / 2}px)`, gap: 0, perspective: '900px' }}
      >
        {FLAVORS.map((f, i) => (
          <div key={f.id} className="shrink-0 snap-center transition-[filter]" style={{ width: w }}>
            <FlavorCard f={f} i={i} w={w} h={w * 1.42} active={i === active} onOpen={onOpen} imgRefs={imgRefs} hidden={hidden === f.id} />
          </div>
        ))}
      </div>
    </section>
  )
}

/** Holographic Foil Card + 3D Tilt on Hover + Text Roll on Hover */
function FlavorCard({
  f,
  i,
  w,
  h,
  active,
  onOpen,
  imgRefs,
  hidden,
}: {
  f: Flavor
  i: number
  w: number
  h: number
  active: boolean
  onOpen: (id: string) => void
  imgRefs: React.MutableRefObject<Record<string, HTMLImageElement | null>>
  hidden: boolean
}) {
  const tiltRef = useRef<HTMLDivElement>(null)
  const onMove = (e: React.PointerEvent) => {
    const el = tiltRef.current
    if (!el || e.pointerType === 'touch') return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${x * 100}%`)
    el.style.setProperty('--my', `${y * 100}%`)
    el.style.setProperty('--hx', String(x * 100))
    el.style.transform = `rotateX(${(0.5 - y) * 14}deg) rotateY(${(x - 0.5) * 18}deg)`
  }
  const onLeave = () => {
    const el = tiltRef.current
    if (!el) return
    el.style.transform = ''
  }
  return (
    <div className="shrink-0 origin-center transition-[filter] duration-300" style={{ width: w, height: h, transform: 'scale(var(--s, 1))' }}>
      <div style={{ perspective: 1000 }} className="h-full w-full">
        <div
          ref={tiltRef}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
          className="holo roll-host relative h-full w-full transition-transform duration-300 ease-out [transform-style:preserve-3d]"
        >
          <div className="cut-claw absolute inset-0" style={{ background: `linear-gradient(160deg, ${f.color}55, rgba(255,255,255,0.08) 40%, ${f.color}33)` }}>
            <div
              className="cut-claw absolute inset-px overflow-hidden"
              style={{ background: `radial-gradient(120% 70% at 50% 85%, ${f.color}38, transparent 60%), linear-gradient(180deg, #111410, #070807)` }}
            >
              <div className="foil" />
              <div className="sparkle" />
              <div className="absolute inset-x-0 top-0 flex items-start justify-between p-5">
                <span className="font-mono text-xs text-white/50">{String(i + 1).padStart(2, '0')}</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.3em]" style={{ color: f.color }}>
                  {f.line}
                </span>
              </div>
              <div className="absolute left-1/2 top-[8%] h-[64%] w-[60%] -translate-x-1/2 rounded-full blur-2xl" style={{ background: `radial-gradient(closest-side, ${f.color}66, transparent)` }} />
              <img
                ref={(el) => {
                  imgRefs.current[f.id] = el
                }}
                src={canSrc(f)}
                alt={`${f.name} can`}
                draggable={false}
                className="absolute left-1/2 top-[6%] h-[64%] w-auto -translate-x-1/2 select-none drop-shadow-[0_24px_30px_rgba(0,0,0,0.7)] transition-transform duration-700 [transform:translateZ(40px)]"
                style={{
                  visibility: hidden ? 'hidden' : 'visible',
                  filter: store.flavorCans[f.id] ? undefined : `hue-rotate(${i * 50}deg)`,
                }}
              />
              <div className="absolute inset-x-0 bottom-0 p-5 [transform:translateZ(30px)]">
                <h3 className="font-display text-[clamp(26px,2.3vw,34px)] uppercase leading-none text-ink">
                  <TextRoll text={f.name} />
                </h3>
                <p className="mt-2 text-xs tracking-wide text-white/55">{f.notes.join(' · ')}</p>
                <button
                  onClick={() => onOpen(f.id)}
                  className="cut-sm mt-4 flex h-10 w-full items-center justify-between px-4 text-[13px] font-semibold tracking-[0.08em] transition-colors"
                  style={{ background: active ? f.color : 'rgba(255,255,255,0.06)', color: active ? f.onColor : '#eef2e8' }}
                  aria-label={`Open ${f.name}`}
                >
                  OPEN
                  <IconArrow className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Dock Magnification */
function Dock({ active, onPick }: { active: number; onPick: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const onMove = (e: React.PointerEvent) => {
    const items = Array.from(ref.current!.children) as HTMLElement[]
    items.forEach((it) => {
      const r = it.getBoundingClientRect()
      const d = Math.abs(e.clientX - (r.left + r.width / 2))
      const s = 1 + 0.75 * Math.max(0, 1 - d / 150) ** 2
      it.style.transform = `translateY(${-(s - 1) * 18}px) scale(${s})`
    })
  }
  const onLeave = () => {
    Array.from(ref.current!.children).forEach((it) => ((it as HTMLElement).style.transform = ''))
  }
  return (
    <div className="absolute bottom-[6.5vh] left-1/2 z-20 -translate-x-1/2">
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="cut-sm flex items-end gap-3 border border-white/10 bg-black/50 px-4 py-2.5 backdrop-blur-md"
        role="tablist"
        aria-label="Pick a flavor"
      >
        {FLAVORS.map((f, i) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={i === active}
            aria-label={f.name}
            onClick={() => onPick(i)}
            className="group relative flex h-11 w-11 origin-bottom items-center justify-center transition-transform duration-200 ease-out"
          >
            <span className="cut-hex absolute inset-0" style={{ background: i === active ? f.color : 'rgba(255,255,255,0.12)', padding: 1 }}>
              <span className="cut-hex block h-full w-full" style={{ background: `radial-gradient(circle at 50% 70%, ${f.color}66, #0a0b0a 70%)` }} />
            </span>
            <img src={canSrc(f)} alt="" className="relative h-9 w-auto" draggable={false} />
            <span className="pointer-events-none absolute -top-8 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.18em] text-ink opacity-0 transition-opacity group-hover:opacity-100">
              {f.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Shared Element Transition + Staggered Entrance */
function FlavorOverlay({ id, imgRefs, onClose }: { id: string; imgRefs: React.MutableRefObject<Record<string, HTMLImageElement | null>>; onClose: () => void }) {
  const f = FLAVORS.find((x) => x.id === id)!
  const rootRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLDivElement>(null)
  const flyRef = useRef<HTMLImageElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const [copied, setCopied] = useState(false)

  const target = () => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    if (vw < 768) {
      const h = vh * 0.34
      return { left: vw / 2 - h / 3, top: vh * 0.08, width: (h * 2) / 3, height: h }
    }
    const h = Math.min(vh * 0.78, 760)
    return { left: vw * 0.25 - h / 3, top: vh * 0.5 - h / 2, width: (h * 2) / 3, height: h }
  }

  useLayoutEffect(() => {
    const src = imgRefs.current[id]
    const r = src?.getBoundingClientRect()
    const fly = flyRef.current!
    getLenis()?.stop()
    history.replaceState(null, '', `#${id}`)
    const tl = gsap.timeline()
    if (r) gsap.set(fly, { left: r.left, top: r.top, width: r.width, height: r.height })
    tl.fromTo(backRef.current, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out' })
      .to(fly, { ...target(), rotation: 0, duration: reducedMotion ? 0 : 0.95, ease: 'expo.inOut' }, 0)
      .fromTo(fly, { rotation: -4 }, { rotation: 0, duration: 0.95, ease: 'expo.inOut' }, 0)
      .fromTo(panelRef.current, { yPercent: 105 }, { yPercent: 0, duration: 0.85, ease: 'expo.out' }, 0.25)
      .fromTo(
        panelRef.current!.querySelectorAll('[data-stag]'),
        { opacity: 0, y: 28 },
        { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.06 },
        0.45,
      )
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    const onResize = () => gsap.set(fly, target())
    window.addEventListener('resize', onResize)
    return () => {
      tl.kill()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const close = (after?: () => void) => {
    if (closing.current) return
    closing.current = true
    const r = imgRefs.current[id]?.getBoundingClientRect()
    const tl = gsap.timeline({
      onComplete: () => {
        history.replaceState(null, '', location.pathname + location.search)
        getLenis()?.start()
        onClose()
        after?.()
      },
    })
    tl.to(panelRef.current, { yPercent: 105, duration: 0.55, ease: 'power3.in' })
      .to(flyRef.current, r ? { left: r.left, top: r.top, width: r.width, height: r.height, duration: 0.8, ease: 'expo.inOut' } : { opacity: 0, duration: 0.4 }, 0.1)
      .to(backRef.current, { opacity: 0, duration: 0.5 }, 0.4)
  }

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}#${id}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div ref={rootRef} className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={f.name}>
      <div
        ref={backRef}
        onClick={() => close()}
        className="absolute inset-0 backdrop-blur-xl"
        style={{ background: 'radial-gradient(80% 80% at 25% 50%, rgb(var(--accent) / 0.22), rgba(3,4,3,0.82) 70%)' }}
      />
      <img
        ref={flyRef}
        src={canSrc(f)}
        alt=""
        className="pointer-events-none fixed z-10 max-w-none object-contain drop-shadow-[0_40px_60px_rgba(0,0,0,0.8)]"
        style={{ filter: store.flavorCans[f.id] ? undefined : `hue-rotate(${FLAVORS.indexOf(f) * 50}deg)` }}
      />
      <div
        ref={panelRef}
        className="cut-claw absolute inset-x-0 bottom-0 z-20 max-h-[60svh] overflow-y-auto border-t border-white/10 bg-[#0a0c0a]/95 md:left-auto md:right-[3vw] md:bottom-[4vh] md:max-h-[86svh] md:w-[min(54vw,760px)]"
      >
        <div className="absolute inset-x-0 top-0 h-px accent-bg" />
        <div className="p-6 md:p-10">
          <div data-stag className="flex items-center justify-between">
            <p className="eyebrow accent-text">
              {f.line} · {String(FLAVORS.indexOf(f) + 1).padStart(2, '0')}/{String(N).padStart(2, '0')}
            </p>
            <button onClick={() => close()} className="cut-sm flex h-10 w-10 items-center justify-center bg-white/5 text-ink hover:bg-white/10" aria-label="Close">
              <IconClose className="h-5 w-5" />
            </button>
          </div>
          <h3 data-stag className="mt-3 font-display text-[clamp(44px,5.4vw,84px)] uppercase leading-[0.9] text-ink">
            {f.name}
          </h3>
          <div data-stag className="mt-4 flex flex-wrap gap-2">
            {f.notes.map((n) => (
              <span key={n} className="cut-sm border border-white/10 bg-white/5 px-3 py-1.5 text-xs tracking-wide text-white/75">
                {n}
              </span>
            ))}
          </div>
          <p data-stag className="mt-6 max-w-[56ch] text-[15px] leading-relaxed text-white/70">
            {f.story}
          </p>
          <dl data-stag className="mt-8 grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-5">
            {STAT_ROWS.map((s) => {
              const v = f.stats[s.key]
              return (
                <div key={s.key} className="bg-[#0a0c0a] p-4">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">{s.label}</dt>
                  <dd className="mt-2 font-display text-3xl text-ink">
                    {v ?? '—'}
                    <span className="ml-1 font-mono text-[10px] text-white/45">{s.unit}</span>
                  </dd>
                  {v == null && <span className="mt-1 inline-block font-mono text-[9px] uppercase tracking-[0.2em] accent-text">To verify</span>}
                </div>
              )
            })}
          </dl>
          <div data-stag className="mt-8 flex flex-wrap items-center gap-4">
            <button onClick={() => close(() => scrollToEl(document.getElementById('find')))} className="btn-chip roll-host h-12 px-6">
              <TextRoll text="Find a store" />
              <IconArrow className="h-4 w-4" />
            </button>
            <button onClick={share} className="font-mono text-xs uppercase tracking-[0.18em] text-white/55 hover:text-ink">
              {copied ? 'Link copied' : `Copy link · #${id}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
