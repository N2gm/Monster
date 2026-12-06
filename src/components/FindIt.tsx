import { useEffect, useRef, useState } from 'react'
import { ClawMark } from './ClawMark'
import { IconArrow } from './icons'
import { isCoarse, reducedMotion } from '../lib/motion'

const ROWS = [
  { title: 'Store locator', note: 'Find a fridge near you' },
  { title: 'Wholesale', note: 'Stock the beast in your store' },
  { title: 'Press', note: 'Assets, contacts and releases' },
]

export function FindIt() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const clawRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = email.trim()
    if (!v) return setError('Drop your email first.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return setError('That email looks off — check the @ and the domain.')
    setError('')
    setDone(true)
  }

  // claw leans toward the pointer
  useEffect(() => {
    if (isCoarse || reducedMotion) return
    const s = { x: 0, y: 0, tx: 0, ty: 0 }
    let raf = 0
    const onMove = (e: PointerEvent) => {
      const r = boxRef.current!.getBoundingClientRect()
      s.tx = ((e.clientX - (r.left + r.width / 2)) / window.innerWidth) * 2
      s.ty = ((e.clientY - (r.top + r.height / 2)) / window.innerHeight) * 2
    }
    let onScreen = false
    const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting))
    io.observe(boxRef.current!)
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!onScreen) return
      s.x += (s.tx - s.x) * 0.07
      s.y += (s.ty - s.y) * 0.07
      if (clawRef.current) clawRef.current.style.transform = `rotateY(${s.x * 28}deg) rotateX(${-s.y * 22}deg) translateZ(0)`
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
    <section id="find" className="edge-tear relative -mt-12 bg-[#0b0d0a] pt-32 md:pt-44" aria-label="Find it">
      <div className="mx-auto grid max-w-[1500px] gap-14 px-6 md:grid-cols-2 md:items-center md:px-[5vw]">
        <div>
          <p className="eyebrow accent-text">07 — Find it</p>
          <h2 className="mt-4 font-display text-[clamp(52px,7vw,124px)] uppercase leading-[0.84] text-ink">
            Find your
            <br />
            <span className="italic accent-text">flavor</span>
          </h2>
          <p className="mt-6 max-w-[40ch] text-[15px] leading-relaxed text-white/60">Leave your email and we'll tell you when your can lands at a store near you.</p>

          <div className="mt-9 min-h-[120px]">
            {done ? (
              <div className="cut-md flex items-center gap-4 border border-[rgb(var(--accent)/0.4)] bg-[rgb(var(--accent)/0.08)] p-5" role="status">
                <ClawMark className="h-10 w-9 shrink-0 accent-text" />
                <div>
                  <p className="font-display text-2xl uppercase text-ink">You're on the list</p>
                  <p className="mt-1 text-sm text-white/60">We'll ping {email.trim()} the moment it's near you.</p>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <div className="flex-1">
                  <label htmlFor="notify-email" className="sr-only">
                    Email
                  </label>
                  <div className={`cut-sm p-px transition-colors ${error ? 'bg-[#ff4d5e]' : 'bg-white/15 focus-within:bg-[rgb(var(--accent))]'}`}>
                    <input
                      id="notify-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="you@email.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (error) setError('')
                      }}
                      aria-invalid={!!error}
                      aria-describedby={error ? 'notify-error' : undefined}
                      className="cut-sm h-14 w-full bg-[#070807] px-5 text-[15px] text-ink outline-none placeholder:text-white/30"
                    />
                  </div>
                  <p id="notify-error" className={`mt-2 h-5 text-sm text-[#ff6b78] transition-opacity ${error ? 'opacity-100' : 'opacity-0'}`} role="alert">
                    {error}
                  </p>
                </div>
                <button type="submit" className="btn-hex group">
                  <span className="sweep" />
                  <span className="flex items-center gap-3">
                    Notify me
                    <IconArrow className="h-5 w-5 accent-text transition-transform duration-500 group-hover:translate-x-1" />
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>

        <div ref={boxRef} className="relative flex aspect-square items-center justify-center [perspective:900px]">
          <div className="absolute inset-[12%] rounded-full blur-3xl" style={{ background: 'radial-gradient(closest-side, rgb(var(--accent) / 0.3), transparent)' }} />
          <div className="absolute inset-[6%] border border-white/5 [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]" />
          <div ref={clawRef} className="relative h-[62%] w-[54%] transition-transform duration-75 [transform-style:preserve-3d]">
            <ClawMark className="absolute inset-0 h-full w-full text-black/60 blur-sm [transform:translateZ(-40px)]" />
            <ClawMark className="absolute inset-0 h-full w-full accent-text drop-shadow-[0_0_30px_rgb(var(--accent)/0.6)]" />
          </div>
        </div>
      </div>

      {/* Hover Inversion Reveal */}
      <div className="mt-24 border-t border-white/10 md:mt-32">
        {ROWS.map((r, i) => (
          <a key={r.title} href="#" onClick={(e) => e.preventDefault()} className="group relative block overflow-hidden border-b border-white/10">
            <span className="absolute inset-0 origin-bottom scale-y-0 accent-bg transition-transform duration-500 ease-[cubic-bezier(.7,0,.2,1)] group-hover:scale-y-100 group-focus-visible:scale-y-100" />
            <span className="relative mx-auto flex max-w-[1500px] items-center justify-between gap-6 px-6 py-7 md:px-[5vw] md:py-10">
              <span className="flex items-baseline gap-5 md:gap-10">
                <span className="font-mono text-xs text-white/40 transition-colors duration-500 group-hover:text-[rgb(var(--accent-ink))]">0{i + 1}</span>
                <span className="font-display text-[clamp(34px,5vw,84px)] uppercase leading-none text-ink transition-colors duration-500 group-hover:text-[rgb(var(--accent-ink))]">
                  {r.title}
                </span>
              </span>
              <span className="flex items-center gap-5">
                <span className="hidden translate-y-3 text-sm opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:text-[rgb(var(--accent-ink))] group-hover:opacity-100 md:block">
                  {r.note}
                </span>
                <IconArrow className="h-7 w-7 -rotate-45 text-ink transition-all duration-500 group-hover:rotate-0 group-hover:text-[rgb(var(--accent-ink))]" />
              </span>
            </span>
          </a>
        ))}
      </div>
      <div className="h-24 md:h-32" />
    </section>
  )
}
