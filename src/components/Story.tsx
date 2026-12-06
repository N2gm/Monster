import { useEffect, useLayoutEffect, useRef } from 'react'
import { gsap, ScrollTrigger, clamp, isCoarse, reducedMotion } from '../lib/motion'

const COPY =
  "Some nights don't end — they just change gear. The rider still circling the track after the floodlights cut. The player one round from the final bracket. The crew loading the van at three in the morning for a sunrise session four hours away. This is for them: a can that looks like the noise they make, built for the hours nobody else is awake for. Crack it. Get back out there."

const ROW_A = ['moto', 'skate', 'rally', 'snow', 'bmx', 'moto']
const ROW_B = ['snow', 'bmx', 'moto', 'rally', 'skate', 'snow']

const CARDS = [
  { img: 'moto', k: 'Dirt', title: 'Night laps', copy: 'Floodlights off, engine still warm. One more lap before the gate closes.' },
  { img: 'snow', k: 'Backcountry', title: 'First chair', copy: 'Headlamps on the lift line. Fresh snow does not wait for anybody.' },
  { img: 'rally', k: 'Motorsport', title: 'Mud season', copy: 'Sideways through the last stage, co-driver counting corners out loud.' },
  { img: 'bmx', k: 'Street', title: 'Under the bridge', copy: 'Neon on wet concrete. The spot is only empty after midnight.' },
]

export function Story() {
  return (
    <section className="relative bg-void" aria-label="Story">
      <ScrollTextReveal />
      <ParallaxRows />
      <CursorReveal />
      <StackingCards />
    </section>
  )
}

/** Scroll Text Reveal */
function ScrollTextReveal() {
  const ref = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const words = Array.from(ref.current!.querySelectorAll<HTMLSpanElement>('[data-w]'))
    if (reducedMotion) {
      words.forEach((w) => (w.style.opacity = '1'))
      return
    }
    const t = ScrollTrigger.create({
      trigger: ref.current,
      start: 'top 78%',
      end: 'bottom 42%',
      onUpdate: (s) => {
        const n = s.progress * words.length
        words.forEach((w, i) => {
          const k = clamp(n - i)
          w.style.opacity = String(0.14 + k * 0.86)
          w.style.color = k > 0 && k < 1 ? 'rgb(var(--accent))' : ''
        })
      },
    })
    return () => t.kill()
  }, [])
  return (
    <div className="mx-auto max-w-[1300px] px-6 pb-28 pt-32 md:px-[5vw] md:pb-40 md:pt-44">
      <p className="eyebrow accent-text">06 — After hours</p>
      <p ref={ref} className="mt-8 font-display text-[clamp(30px,4.4vw,72px)] uppercase leading-[1.02] text-ink">
        {COPY.split(' ').map((w, i) => (
          <span key={i} data-w className="transition-colors duration-200" style={{ opacity: 0.14 }}>
            {w}{' '}
          </span>
        ))}
      </p>
    </div>
  )
}

/** Parallax Rows */
function ParallaxRows() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (reducedMotion) return
    const ctx = gsap.context(() => {
      const rows = gsap.utils.toArray<HTMLElement>('[data-row]')
      rows.forEach((r, i) => {
        gsap.fromTo(
          r,
          { xPercent: i % 2 ? -28 : -4 },
          { xPercent: i % 2 ? -6 : -34, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top bottom', end: 'bottom top', scrub: 1.2 } },
        )
      })
    }, ref)
    return () => ctx.revert()
  }, [])
  return (
    <div ref={ref} className="space-y-4 overflow-hidden py-6 md:space-y-6">
      {[ROW_A, ROW_B].map((row, ri) => (
        <div key={ri} data-row className="flex w-max gap-4 md:gap-6">
          {row.map((n, i) => (
            <div key={i} className={`cut-md relative shrink-0 overflow-hidden ${ri ? 'h-[26vh] w-[44vh]' : 'h-[34vh] w-[52vh]'}`}>
              <img src={`/img/${n}.webp`} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-[1.2s] hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/** Cursor Reveal Mask */
function CursorReveal() {
  const ref = useRef<HTMLDivElement>(null)
  const revealRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    const rv = revealRef.current!
    const pos = { x: 0.6, y: 0.45, r: 0 }
    const target = { x: 0.6, y: 0.45, r: 0 }
    let raf = 0
    let inside = false
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      target.x = (e.clientX - r.left) / r.width
      target.y = (e.clientY - r.top) / r.height
      inside = target.x >= 0 && target.x <= 1 && target.y >= 0 && target.y <= 1
    }
    // only animate the spotlight while the section is on screen
    let onScreen = false
    const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting))
    io.observe(el)
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      if (!onScreen) return
      if (isCoarse || reducedMotion) {
        const t = now / 1000
        target.x = 0.5 + Math.sin(t * 0.5) * 0.28
        target.y = 0.5 + Math.sin(t * 0.8) * 0.22
        inside = true
      }
      target.r = inside ? 1 : 0
      pos.x += (target.x - pos.x) * 0.12
      pos.y += (target.y - pos.y) * 0.12
      pos.r += (target.r - pos.r) * 0.08
      const rad = 6 + pos.r * 16
      const m = `radial-gradient(circle ${rad}vmax at ${pos.x * 100}% ${pos.y * 100}%, #000 55%, transparent 100%)`
      rv.style.maskImage = m
      rv.style.webkitMaskImage = m
    }
    raf = requestAnimationFrame(tick)
    window.addEventListener('pointermove', onMove)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
    }
  }, [])
  return (
    <div className="mx-auto grid max-w-[1500px] gap-10 px-6 py-28 md:grid-cols-[0.7fr_1.3fr] md:items-center md:px-[5vw] md:py-40">
      <div>
        <p className="eyebrow accent-text">Look closer</p>
        <h3 className="mt-4 font-display text-[clamp(40px,4.6vw,80px)] uppercase leading-[0.9] text-ink">
          One more
          <br />
          round
        </h3>
        <p className="mt-5 max-w-[34ch] text-[15px] leading-relaxed text-white/60">
          Move across the frame. The lights only come up where you look — the same way the room disappears when the match goes long.
        </p>
      </div>
      <div ref={ref} className="cut-claw relative aspect-[4/5] w-full cursor-crosshair overflow-hidden md:aspect-[16/11]">
        <img src="/img/gamer.webp" alt="Gamer lit by a monitor glow" className="absolute inset-0 h-full w-full object-cover opacity-50 grayscale [filter:grayscale(1)_brightness(0.45)_contrast(1.2)]" />
        <div ref={revealRef} className="absolute inset-0">
          <img src="/img/gamer.webp" alt="" className="h-full w-full object-cover [filter:saturate(1.35)_contrast(1.1)]" />
          <div className="absolute inset-0 mix-blend-color" style={{ background: 'rgb(var(--accent) / 0.25)' }} />
        </div>
        <div className="pointer-events-none absolute bottom-4 left-4 font-mono text-[10px] uppercase tracking-[0.24em] text-white/50">Frame 02 · Reveal</div>
      </div>
    </div>
  )
}

/** Stacking Cards */
function StackingCards() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (reducedMotion) return
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-card]')
      cards.forEach((c, i) => {
        const next = cards[i + 1]
        if (!next) return
        gsap.to(c.firstElementChild, {
          scale: 0.9,
          filter: 'brightness(0.45)',
          ease: 'none',
          scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 15%', scrub: 0.8 },
        })
      })
    }, ref)
    return () => ctx.revert()
  }, [])
  return (
    <div ref={ref} className="mx-auto max-w-[1400px] px-5 pb-24 md:px-[5vw] md:pb-36">
      <div className="mb-10 flex items-end justify-between">
        <h3 className="font-display text-[clamp(40px,4.6vw,80px)] uppercase leading-[0.9] text-ink">
          Field
          <br />
          notes
        </h3>
        <p className="font-mono text-xs text-white/40">04 entries</p>
      </div>
      {CARDS.map((c, i) => (
        <div key={c.title} data-card className="sticky mb-[8vh] h-[72svh] md:h-[68svh]" style={{ top: `calc(var(--nav-h) + 3vh + ${i * 22}px)` }}>
          <div className="cut-claw relative grid h-full origin-top overflow-hidden bg-[#0d0f0c] md:grid-cols-[1.35fr_1fr]">
            <div className="relative h-full min-h-[38svh] overflow-hidden">
              <img src={`/img/${c.img}.webp`} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#0d0f0c]/40" />
            </div>
            <div className="flex flex-col justify-between p-6 md:p-10">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs accent-text">0{i + 1}</span>
                <span className="eyebrow text-white/45">{c.k}</span>
              </div>
              <div>
                <h4 className="font-display text-[clamp(36px,4vw,68px)] uppercase leading-[0.9] text-ink">{c.title}</h4>
                <p className="mt-4 max-w-[32ch] text-[15px] leading-relaxed text-white/60">{c.copy}</p>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
